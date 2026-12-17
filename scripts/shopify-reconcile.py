"""Reconcile the verified December snapshot locally. No database or network writes."""
import argparse
import csv
import json
import re
import runpy
from collections import Counter, defaultdict
from pathlib import Path

loader = runpy.run_path(str(Path(__file__).with_name("shopify-history.py")))
cents, require = loader["cents"], loader["require"]

def phone(value):
    return re.sub(r"\D", "", value)


def normalized(value):
    return " ".join(value.strip("'").lower().split())


def reconcile(folder):
    # Manually checked Shopify Admin totals, paid amounts and signed balances in USD cents.
    # Negative balances denote "Refund owed". Never initiate payments from this report.
    admin = json.loads((folder / "admin-balances-2026-12-17.json").read_text())
    data = loader["prepare"](folder)
    hashes = dict(line.split("  ", 1)[::-1] for line in (folder / "SHA256SUMS").read_text().splitlines())
    customers = {}
    phones = defaultdict(set)
    for row in loader["rows"](folder, "customers_export.zip", hashes):
        key = int(row["Customer ID"].lstrip("'"))
        customers[key] = row
        for column in ("Phone", "Default Address Phone"):
            number = phone(row[column])
            if len(number) >= 7:
                phones[number].add(key)

    tips = Counter()
    headers = {}
    for row in loader["rows"](folder, "orders_export_1.zip", hashes):
        if row["Id"]:
            headers[row["Name"]] = row
        if normalized(row["Lineitem name"]) == "tip":
            tips[row["Name"]] += cents(row["Lineitem price"]) * int(row["Lineitem quantity"])

    groups = defaultdict(list)
    candidates = {}
    for order in data["orders"]:
        num = order["order_number"]
        key = order["candidate_id"]
        if key is None:
            row = headers[num]
            keys = phones[phone(row["Phone"])]
            require(not row["Email"].strip() and len(keys) == 1, "No unique phone candidate")
            key, = keys
            customer = customers[key]
            full = normalized(customer["First Name"] + " " + customer["Last Name"])
            postcode = normalized(customer["Default Address Zip"])
            require(not customer["Email"].strip() and full and postcode and
                    full == normalized(row["Shipping Name"]) == normalized(row["Billing Name"]) and
                    postcode == normalized(row["Shipping Zip"]) and customer["Total Orders"] == "1",
                    "Insufficient evidence for a historical candidate")
            candidates[num] = key
        groups[key].append(order)

    review = []
    for key, orders in groups.items():
        customer = customers[key]
        spent = cents(customer["Total Spent"])
        paid = sum(o["net_paid_cents"] for o in orders)
        tip = sum(tips[o["order_number"]] for o in orders)
        for order in orders:
            n = order["order_number"]
            net = order["net_paid_cents"]
            gap = order["total_cents"] - order["refunded_cents"] - net
            if gap == 0 and n not in candidates:
                continue
            require(int(customer["Total Orders"]) == len(orders), "Customer order count differs")
            admin_total, admin_paid, balance = admin.get(n, (None, None, None))
            if n in admin:
                require(admin_paid == net and admin_total - admin_paid == balance, "Admin amount changed")
            if balance:
                require(spent == paid - tip + balance, "Unexplained Shopify customer total")
                result = "refund shown" if balance < 0 else "partial payment"
            else:
                require(spent == paid - tip, "Customer spend does not support net payments")
                result = "net supported" if gap else "no payment mismatch"
            require(re.fullmatch(r"#[0-9]+", n), "Invalid order number")
            review.append(dict(order=n, shopify_customer_id=key, match="phone name postcode only"
                               if n in candidates else "email candidate", payment=result,
                               csv_after_refunds_cents=net+gap, successful_net_cents=net,
                               customer_spend_cents=spent, customer_net_cents=paid, customer_tips_cents=tip,
                               admin_total_cents=admin_total, admin_balance_cents=balance))
    require(len(review) == 80 and len(candidates) == 7, "Unexpected exception count")
    return review


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--save", action="store_true", help="Create a private report beside the archive files")
    args = parser.parse_args()
    report = reconcile(args.archive)
    print(Counter(r["payment"] for r in report))
    print("Historical-only phone matches:", sum(r["match"].startswith("phone") for r in report))
    if args.save:
        import os
        path = args.archive.resolve() / "reconciliation-2026-12-17.csv"
        require(Path(__file__).resolve().parents[1] not in path.parents, "Keep report outside repository")
        with open(path, "x", newline="", opener=lambda p, flags: os.open(p, flags, 0o600)) as out:
            writer = csv.DictWriter(out, fieldnames=report[0].keys())
            writer.writeheader()
            writer.writerows(report)
