// Times of day kept as "HH:mm" (24-hour), the value a native time input gives.

const pad = (number) => String(number).padStart(2, "0");

export const toParts = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return { hour: hours % 12 || 12, minute: minutes, period: hours % 24 < 12 ? "AM" : "PM" };
};

export const fromParts = ({ hour, minute, period }) =>
  `${pad((hour % 12) + (period === "PM" ? 12 : 0))}:${pad(minute)}`;

// The next hour on a 12-hour clock: 12 -> 1 going up, 1 -> 12 going down.
// AM / PM stays as it is; that has its own button.
export const stepHour = (hour, direction) => ((hour - 1 + direction + 12) % 12) + 1;

// The next minute that is a multiple of `step`: 7 -> 15 going up, 7 -> 0 going
// down. Wraps inside the hour.
export const stepMinute = (minute, direction, step) => {
  const next = direction > 0 ? Math.floor(minute / step) * step + step : Math.ceil(minute / step) * step - step;
  if (next >= 60) return 0;
  return next < 0 ? Math.floor(59 / step) * step : next;
};

// The coming `step` minutes mark, to start from when nothing is picked yet.
export const upcomingTime = (step, now = new Date()) => {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const next = (Math.floor(minutes / step) * step + step) % 1440;
  return `${pad(Math.floor(next / 60))}:${pad(next % 60)}`;
};
