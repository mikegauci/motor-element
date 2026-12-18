alter table public.generated_car_images
  add column if not exists original_storage_path text;
