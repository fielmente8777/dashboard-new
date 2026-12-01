import { Navigate, useLocation } from "react-router-dom";

// An old address: go to the new one (a dashboard page path), keeping ?query.
const MovedTo = ({ to }) => {
  const { pathname, search } = useLocation();
  const base = pathname.slice(0, pathname.indexOf("/channel/"));
  return <Navigate to={`${base}/${to}${search}`} replace />;
};

export default MovedTo;
