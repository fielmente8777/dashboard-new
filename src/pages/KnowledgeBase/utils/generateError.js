export const GENERATE_ERROR = "Something went wrong while generating the knowledge base. Please try again.";
export const SERVICE_ERROR = "Knowledge bases can't be generated right now. This is on Eazotel's side, not your AI credits. Please contact Eazotel support.";

// The AI company's own billing and key errors are for Eazotel's team: a hotel reading "your credit
// balance is too low, purchase credits" would think it is about its own AI wallet.
const PROVIDER_PROBLEM = /anthropic|openai|api[ _-]?key|plans & billing|exceeded your current quota/i;

export const generateErrorMessage = (message) => (!message ? GENERATE_ERROR : PROVIDER_PROBLEM.test(message) ? SERVICE_ERROR : message);
