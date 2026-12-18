alter table public.generated_car_images
  add column if not exists cutout_storage_path text;
