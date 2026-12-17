import { useApiAction } from "../../../hooks/useApiAction";

// useApiAction for CMS saves. The pages read gian-new's website API (redux/api/websiteApi.js),
// whose cache tags reload what was just saved.
export const useCmsAction = () => useApiAction();
