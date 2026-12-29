// The messages sent by themselves to new leads and guests, as gian stores them:
//   { eazbot, webform, metaLead, googleLead, whatsapp }, each
//   { enabled, type, templateName, message, flowId, templateMeta }

// Where a new lead can come from; each can get its own automatic message.
// WhatsApp lets a business write first with an approved template only, so the lead
// sources (`first`) offer templates; a guest who wrote to you can also get text or a flow.
export const MODULES = [
  { key: "eazbot", label: "Eazbot leads", description: "Visitors who chat with your website bot", first: true },
  { key: "webform", label: "Website form leads", description: "Enquiries from forms on your website", first: true },
  { key: "metaLead", label: "Meta leads", description: "Facebook and Instagram lead ads", first: true },
  { key: "googleLead", label: "Google leads", description: "Google Ads lead forms", first: true },
  { key: "whatsapp", label: "WhatsApp", description: "New guests who message you first" },
];

export const LEAD_SOURCES = MODULES.filter((module) => module.first);

export const defaultConfig = { enabled: false, type: "template", templateName: "", message: "", flowId: "" };

// A lead source saved as text or a flow sends nothing: it is shown as a template
// still to be chosen.
export const toConfigs = (autoMessage) =>
  Object.fromEntries(
    MODULES.map(({ key, first }) => {
      const config = { ...defaultConfig, ...(autoMessage?.[key] || {}) };
      if (!first || config.type === "template") return [key, config];
      return [key, { ...defaultConfig, enabled: config.enabled }];
    }),
  );

// what gian needs to send a template without asking Meta again
const templateMeta = (name, templates) => {
  const template = templates.find((item) => item.name === name);
  if (!template) return null;
  const get = (type) => template.components?.find((component) => component.type === type);
  return {
    name: template.name,
    language: template.language || "en",
    bodyText: get("BODY")?.text || "",
    variables: get("BODY")?.example?.body_text?.[0] || [],
    headerVariables: get("HEADER")?.example?.header_text || [],
    headerType: get("HEADER")?.format || null,
    buttons: get("BUTTONS")?.buttons || [],
  };
};

// the screen's settings in the shape gian saves
export const toSaved = (configs, templates) =>
  Object.fromEntries(
    MODULES.map(({ key }) => {
      const config = configs[key];
      if (!config.enabled) return [key, { enabled: false }];
      return [
        key,
        {
          enabled: true,
          type: config.type,
          templateName: config.templateName || null,
          message: config.type === "text" ? config.message : null,
          flowId: config.type === "flow" ? config.flowId : null,
          // a template that is not in the list now keeps what was saved with it
          templateMeta:
            config.type === "template" ? templateMeta(config.templateName, templates) || config.templateMeta || null : null,
        },
      ];
    }),
  );

// can be sent now, or by itself as soon as WhatsApp approves it
export const isUsable = (template) => !template.status || ["APPROVED", "PENDING"].includes(template.status);

const isSet = (config) => Boolean(config.enabled && config.templateName);

// no new lead is thanked, whatever the source
export const thanksNobody = (autoMessage) => {
  const configs = toConfigs(autoMessage);
  return !LEAD_SOURCES.some(({ key }) => isSet(configs[key]));
};

export const findThankYou = (templates = []) => {
  const usable = templates.filter((item) => isUsable(item) && /thank/i.test(item.name));
  return usable.find((item) => item.status !== "PENDING") || usable[0] || null;
};

// every lead source on, with this template; a source that already has its own
// template, and the reply to guests who write first, stay as they are
export const withThankYou = (autoMessage, template) => {
  const configs = toConfigs(autoMessage);
  for (const { key } of LEAD_SOURCES) {
    if (!isSet(configs[key])) configs[key] = { ...defaultConfig, enabled: true, templateName: template.name };
  }
  return configs;
};

// The name to start from. A property saved as one word in small letters is a login
// ("aspaserviceapartments"), so the number's WhatsApp display name is used when it reads better.
export const startingName = (propertyName, displayName) => {
  const property = String(propertyName || "").trim();
  const display = String(displayName || "").trim();
  const isLogin = !/[\s\p{Lu}]/u.test(property);
  return guestFacingName(isLogin && /[\s\p{Lu}]/u.test(display) ? display : property);
};

// "naad wellness" -> "Naad Wellness"; a name written with capitals is kept
export const guestFacingName = (name) => {
  const text = String(name || "").trim().replace(/\s+/g, " ");
  return text === text.toLowerCase() ? text.replace(/(^|[\s&-])\p{L}/gu, (letter) => letter.toUpperCase()) : text;
};
