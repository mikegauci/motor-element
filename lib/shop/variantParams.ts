export const VARIANT_COLOR_PARAM = "color";
export const VARIANT_SIZE_PARAM = "size";

export function variantParamKey(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[\s_-]+/g, " ").trim();
}
