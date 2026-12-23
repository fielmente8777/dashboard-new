// The rules of the "Add location" form, kept out of the component so they can be tested.
// `countries` is data/constant countriesCode: [{ name: "IND", code: "+91" }].

const digitsOf = (value) => String(value ?? "").replace(/\D/g, "");

// Google's country names -> our codes, for dialling codes that several countries share
const SHARED_CODES = { "united states": "USA", usa: "USA", canada: "CAN", russia: "RUS", kazakhstan: "KAZ", "united kingdom": "GBR", uk: "GBR", italy: "ITA" };

// "+91 124 620 1531" -> { dialCountry: "IND", phone: "1246201531" }.
// A local number ("098765 43210") keeps the country code that is selected.
export const splitPhone = (raw, countryName, countries) => {
  const digits = digitsOf(raw);
  if (!digits) return {};
  if (!String(raw).trim().startsWith("+")) return { phone: digits.replace(/^0+/, "") };

  const candidates = countries
    .map(({ name, code }) => ({ iso: name, digits: digitsOf(code) }))
    .filter((c) => c.digits && digits.startsWith(c.digits))
    .sort((a, b) => b.digits.length - a.digits.length);
  const longest = candidates[0];
  if (!longest) return { phone: digits };
  const iso = SHARED_CODES[String(countryName ?? "").trim().toLowerCase()];
  const country = candidates.find((c) => c.digits === longest.digits && c.iso === iso) ?? longest;
  return { dialCountry: country.iso, phone: digits.slice(country.digits.length) };
};

// Google's kind of place -> one of the account's categories, when it has that one
const categoryOf = (type, names) => {
  const wanted = type === "Boutique Hotel" ? "Boutique Stay" : type;
  return names.find((name) => name.toLowerCase() === String(wanted ?? "").toLowerCase());
};

// The form fields a property found on Google fills in. What Google doesn't know is left as it was typed.
export const matchToForm = (match, categoryNames, countries) => {
  const d = match.details ?? {};
  const street = [d.address, d.locality].filter(Boolean).join(", ");
  const category = categoryOf(d.accommodationType, categoryNames);
  return {
    name: d.hotelName || match.title || "",
    ...(street && { address: street }),
    ...(d.city && { city: d.city }),
    ...(d.state && { state: d.state }),
    ...(d.country && { country: d.country }),
    ...(d.pinCode && { pincode: d.pinCode }),
    ...(category && { category }),
    ...splitPhone(d.hotelPhone, d.country, countries),
  };
};

// { field: message } for what is missing or wrong; {} when it can be saved.
export const validateLocation = (form) => {
  const errors = {};
  const phone = digitsOf(form.phone);
  if (!form.name.trim()) errors.name = "Enter the property name.";
  if (!form.category.trim()) errors.category = "Type your kind of business.";
  if (!phone) errors.phone = "Enter the phone number.";
  else if (phone.length < 6 || phone.length > 14) errors.phone = "Enter a valid phone number.";
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = "Enter a valid email address.";
  if (!form.city.trim()) errors.city = "Enter the city.";
  if (!form.country.trim()) errors.country = "Enter the country.";
  return errors;
};

// What gian-new's POST /api/v1/properties takes.
export const toLocation = (form, countries) => {
  const dial = countries.find((c) => c.name === form.dialCountry)?.code ?? "";
  return {
    name: form.name.trim(),
    category: form.category.trim(),
    phone: `${dial}${digitsOf(form.phone).replace(/^0+/, "")}`,
    email: form.email.trim(),
    address: form.address.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    country: form.country.trim(),
    pinCode: form.pincode.trim(),
  };
};
