import { useGetAiKnowledgeSettingsQuery } from "../../redux/api/aiKnowledgeApi";

// Whether this location has a knowledge base the AI can answer from. `undefined` while loading or when
// the check failed: the server decides anyway, it refuses to publish or turn on an agent without one.
export const useHasKnowledge = (hid) => {
  const { currentData } = useGetAiKnowledgeSettingsQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  return currentData ? Boolean(currentData.knowledgeBase) : undefined;
};
