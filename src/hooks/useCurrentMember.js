import { useMemo } from "react";
import { useSelector } from "react-redux";

const lower = (value) => String(value || "").trim().toLowerCase();

// The signed-in person as a team member ({ userName, emailId, phone }), for
// "Assign to me" / Attempted by. Taken from the team list when they are in it
// (so the name matches what the team picks), else from the login.
export const useCurrentMember = (users = []) => {
  const authUser = useSelector((state) => state.userProfile.authUser);
  return useMemo(() => {
    const email = authUser?.emailId;
    if (!email) return null;
    const member = users.find((user) => lower(user.emailId) === lower(email));
    if (member) return member;
    const name = authUser?.userName || authUser?.displayName;
    return name ? { userName: name, emailId: email, phone: authUser?.phone } : null;
  }, [users, authUser]);
};

// Is this record (a lead or a chat) already set to me? Email first, then the name.
export const isAssignedTo = (me, assignee, assigneeEmail) => {
  if (!me) return false;
  if (assigneeEmail && me.emailId) return lower(assigneeEmail) === lower(me.emailId);
  return Boolean(assignee) && lower(assignee) === lower(me.userName);
};
