// Server-sent events text -> the complete events in it, and the unfinished rest.
// Comments (": ping") and events without readable data are left out.
export const splitEvents = (text) => {
  const blocks = text.split("\n\n");
  const rest = blocks.pop();
  const events = blocks.flatMap((block) => {
    const field = (name) => block.split("\n").find((line) => line.startsWith(`${name}: `))?.slice(name.length + 2);
    try {
      const data = JSON.parse(field("data"));
      return data ? [{ name: field("event"), data }] : [];
    } catch {
      return [];
    }
  });
  return { events, rest };
};
