"""Validate the December Shopify snapshot and optionally rehearse in local Postgres."""
import argparse
import base64
import csv
import hashlib
import io
import json
import runpy
import subprocess
import zipfile
from collections import Counter
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "supabase/migrations/20261217190000_shopify_history.sql"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def cents(value):
    amount = Decimal(value) * 100
    require(amount.is_finite() and amount == int(amount), "Invalid currency precision")
    return int(amount)


def rows(folder, name, hashes):
    raw = (folder / name).read_bytes()
    require(hashlib.sha256(raw).hexdigest() == hashes[name], "Checksum failure: " + name)
    if name.endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            member, = archive.namelist()
            require(member.endswith(".csv"), "Expected one CSV")
            raw = archive.read(member)
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
    for row in reader:
        require(None not in row and None not in row.values(), "Malformed CSV")
        yield row


def prepare(folder):
    hashes = {name: digest for digest, name in
              (s.split("  ", 1) for s in (folder / "SHA256SUMS").read_text().splitlines())}
    customers, emails, orders, items = {}, {}, {}, []
    for r in rows(folder, "customers_export.zip", hashes):
        key = int(r["Customer ID"].lstrip("'"))
        email = r["Email"].strip().lower() or None
        require(key not in customers and email not in emails, "Ambiguous customer")
        if email:
            emails[email] = key
        require(r["Accepts Email Marketing"] in ("yes", "no"), "Unknown consent")
        customers[key] = dict(shopify_id=key, email=email,
                              full_name=(r["First Name"] + " " + r["Last Name"]).strip(),
                              email_opt_in=r["Accepts Email Marketing"] == "yes")

    paid, numbers = Counter(), {}
    for r in rows(folder, "transactions_export_1 (1).csv", hashes):
        key = int(r["Order"])
        require(numbers.setdefault(key, r["Name"]) == r["Name"], "Conflicting order numbers")
        require(r["Currency"] == "USD" and r["Status"] in
                ("success", "failure", "pending", "error"), "Unexpected transaction")
        if r["Status"] == "success":
            require(r["Kind"] in ("sale", "capture", "refund"), "Unexpected payment kind")
            paid[key] += cents(r["Amount"]) * (-1 if r["Kind"] == "refund" else 1)

    by_number = {number: key for key, number in numbers.items()}
    require(len(by_number) == len(numbers), "Duplicate transaction order number")
    lines = Counter()
    for r in rows(folder, "orders_export_1.zip", hashes):
        key = by_number[r["Name"]]
        if r["Id"]:
            require(int(r["Id"]) == key and key not in orders and r["Currency"] == "USD",
                    "Order header mismatch")
            email = r["Email"].strip().lower()
            orders[key] = dict(shopify_id=key, order_number=r["Name"],
                               candidate_id=emails.get(email), placed_at=r["Created at"],
                               financial_status=r["Financial Status"],
                               fulfillment_status=r["Fulfillment Status"],
                               cancelled_at=r["Cancelled at"] or None, currency=r["Currency"],
                               total_cents=cents(r["Total"]), refunded_cents=cents(r["Refunded Amount"] or "0"),
                               net_paid_cents=paid[key])
        lines[key] += 1
        items.append(dict(order_id=key, line_no=lines[key], title=r["Lineitem name"],
                          sku=r["Lineitem sku"] or None, quantity=int(r["Lineitem quantity"]),
                          price_cents=cents(r["Lineitem price"])))
    require(orders.keys() == numbers.keys(), "Unmatched transactions")
    require((len(customers), len(orders), len(items)) == (3159, 2297, 5510), "Incomplete snapshot")
    return dict(customers=list(customers.values()), orders=list(orders.values()), items=items)


def reconciled(folder):
    data = prepare(folder)
    report = runpy.run_path(str(ROOT / "scripts/shopify-reconcile.py"))["reconcile"](folder)
    review = {row["order"]: row for row in report}
    balances = []
    for order in data["orders"]:
        entry = review.get(order["order_number"], {})
        balance = entry.get("admin_balance_cents")
        order["admin_balance_cents"] = balance
        order["historical_phone_candidate"] = (
            entry["shopify_customer_id"] if entry.get("match") == "phone name postcode only" else None
        )
        if balance:
            balances.append(balance)
    require(sorted(balances) == [-6750, -405, -1, 950, 2995, 4000], "Unexpected manual review amounts")
    return data


def rehearse(data, socket, port):
    # Only for a blank, disposable local cluster. No external connection or commit.
    require(socket.is_dir() and socket.is_absolute(), "Expected an absolute local socket directory")
    sql = ["""begin;
        create role anon;
        create role authenticated;
        create table public.customers (
          id uuid primary key default gen_random_uuid(), email text unique not null,
          name text not null, marketing_consent boolean default false, anonymised_at timestamptz
        );""", SCHEMA.read_text()]
    for table, records in data.items():
        fields = ", ".join(records[0])
        # Only fixed column names and base64 reach psql, never raw CSV or psql commands.
        for i in range(0, len(records), 250):
            encoded = base64.b64encode(json.dumps(records[i:i+250]).encode()).decode()
            sql.append(f"""insert into shopify_history.{table} ({fields})
                select {fields} from jsonb_populate_recordset(null::shopify_history.{table},
                convert_from(decode('{encoded}', 'base64'), 'UTF8')::jsonb);""")
    preview = (ROOT / "scripts/shopify-crm-preview.sql").read_text()
    sql.extend([preview, preview, """
        select count(*) as customers, count(crm_id) as crm_candidates,
          count(*) filter (where email_opt_in) as historical_opt_ins from shopify_history.customers;
        select count(*) as orders, count(*) filter (where payment_mismatch) as mismatches,
          count(*) filter (where candidate_id is null) as no_match,
          count(*) filter (where payment_mismatch or candidate_id is null) as initial_exceptions,
          count(review_reason) as manual_reviews
          from shopify_history.orders;
        select count(*) as items from shopify_history.items;
        do $$ begin
          if (select count(*) from public.customers) <> 3141
            or (select count(crm_id) from shopify_history.customers) <> 3141
            or exists (select from public.customers where marketing_consent)
            or (select count(*) from shopify_history.orders where payment_mismatch or candidate_id is null) <> 80
            or (select count(*) from shopify_history.orders where payment_mismatch) <> 75
            or (select count(*) from shopify_history.orders where candidate_id is null) <> 7
            or (select count(historical_phone_candidate) from shopify_history.orders) <> 7
            or (select count(*) from shopify_history.orders where review_reason='partial_payment') <> 3
            or (select count(*) from shopify_history.orders where review_reason='refund_owed') <> 3
            or has_schema_privilege('anon' ,'shopify_history','USAGE')
            or has_schema_privilege('authenticated','shopify_history','USAGE')
          then raise exception 'History rehearsal failed'; end if;
        end $$;
        rollback;"""])
    subprocess.run(["psql", "-Xq", "-w", "-v", "ON_ERROR_STOP=1", "-h", str(socket),
                    "-p", str(port), "-d", "postgres"], input="\n".join(sql), text=True, check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--socket", type=Path, help="Disposable blank local PostgreSQL cluster")
    parser.add_argument("--port", type=int, default=54837)
    args = parser.parse_args()
    snapshot = reconciled(args.archive)
    print({k: len(v) for k, v in snapshot.items()})
    if args.socket:
        rehearse(snapshot, args.socket, args.port)
