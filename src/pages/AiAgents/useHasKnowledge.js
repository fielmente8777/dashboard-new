import { useGetAiKnowledgeSettingsQuery } from "../../redux/api/aiKnowledgeApi";

// Whether this location has a knowledge base the AI can answer from. `undefined` while loading or when
// the check failed: the server decides anyway, it refuses to publish or turn on an agent without one.
export const useHasKnowledge = (hid) => {
  const { currentData, isError } = useGetAiKnowledgeSettingsQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  // after a failed refresh the last answer may be old: a knowledge base can have been added since
  return currentData && !isError ? Boolean(currentData.knowledgeBase) : undefined;
};
