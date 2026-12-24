// "2027-01-10" -> "10 Jan"; "" when there is no date
export const readableDate = (iso) => {
  const date = iso ? new Date(`${iso}T00:00:00`) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : "";
};
