const findComponent = (template, type) =>
  template?.components?.find((component) => component.type === type);

// The values a template is sent with, starting from its sample values:
// { body: [...], header: [...] }
export const getTemplateDefaults = (template) => ({
  body: [...(findComponent(template, "BODY")?.example?.body_text?.[0] || [])],
  header: [...(findComponent(template, "HEADER")?.example?.header_text || [])],
});

// "Hi {{1}}", "Dear *{{1}}*": the first value is the guest's name
const GREETS_GUEST = /(?:^|[^\p{L}])(?:hi|hello|hey|dear|namaste|welcome)[\s,!*_]*\{\{1\}\}/iu;

// The values for one guest: a template that greets {{1}} gets their first name. Its
// sample ("Rohit") is a made-up person and must not reach a real one.
export const getValuesForGuest = (template, firstName) => {
  const values = getTemplateDefaults(template);
  if (firstName && values.body.length && GREETS_GUEST.test(findComponent(template, "BODY")?.text || "")) {
    values.body[0] = firstName;
  }
  return values;
};

// What the send API expects for a template and its values.
export const buildTemplatePayload = (phone, template, values) => ({
  phone,
  templateName: template.name,
  templateLanguage: template.language || "en",
  templateParams: values.body,
  templateParamsHeader: values.header,
});

// true when every {{n}} of the template has a value
export const isTemplateFilled = (values) =>
  [...values.body, ...values.header].every((value) => String(value).trim());
