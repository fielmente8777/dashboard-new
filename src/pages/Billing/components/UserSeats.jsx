import { Minus, Plus, UserCog, Users } from "lucide-react";
import { rupees } from "../../../redux/api/billingApi";
import { userPrices, usersWord } from "../billingText";

const MAX_USERS = 200; // the server's limit per kind

// Step 3: how many people use Eazotel. The plan's full users are included (the admin is one of
// them); extra full users and front-desk users are paid per user per month. `team` is
// GET /team/seats when the hotel already has a team, to show how many places are taken.
export default function UserSeats({ plan, settings, seats, onSeats, frontDeskSeats, onFrontDeskSeats, team }) {
  const included = plan.limits.teamMembers;
  const prices = userPrices(plan, settings);
  const unlimitedFull = included < 0;
  const freeFrontDesk = prices.frontDesk === 0;

  return (
    <section aria-labelledby="users-heading">
      <h2 id="users-heading" className="text-base font-semibold text-app-text">
        3. How many people will use Eazotel?
      </h2>
      <p className="mt-0.5 mb-3 text-xs text-app-text-muted">
        {unlimitedFull
          ? `${plan.name} includes every user you need.`
          : `${plan.name} includes ${included} full ${usersWord(included)}${included > 1 ? ", one of them the admin" : " (the admin)"}. Add more anytime; remove at renewal.`}
      </p>

      <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-2">
        <Stepper
          icon={Users}
          title="Extra full users"
          price={unlimitedFull ? "Included" : `${rupees(prices.extraUser)}/user/month`}
          text="Sales, reservations and managers: leads, CRM, reports, marketing."
          value={seats}
          onChange={onSeats}
          disabled={unlimitedFull}
          usage={team?.enforced ? `${team.full.used} full ${usersWord(team.full.used)} on your team today` : null}
          label="extra full user"
        />
        <Stepper
          icon={UserCog}
          title="Front-desk users"
          price={freeFrontDesk ? "Included" : `${rupees(prices.frontDesk)}/user/month`}
          text="Check-in, check-out and bookings view only. No CRM or reports."
          value={frontDeskSeats}
          onChange={onFrontDeskSeats}
          disabled={freeFrontDesk}
          usage={team?.enforced ? `${team.frontDesk.used} front-desk ${usersWord(team.frontDesk.used)} on your team today` : null}
          label="front-desk user"
        />
      </div>
    </section>
  );
}

function Stepper({ icon: Icon, title, price, text, value, onChange, disabled, usage, label }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-app-border! bg-app-surface p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-content-center rounded-lg bg-app-surface-secondary text-app-text-muted">
          <Icon className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-app-text">
            {title} <span className="font-normal text-app-text-muted">· {price}</span>
          </p>
          <p className="mt-0.5 text-xs leading-snug text-app-text-muted">{text}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-app-text-muted">{usage}</span>
        {disabled ? (
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">No extra cost</span>
        ) : (
          <div className="flex items-center overflow-hidden rounded-lg border border-app-border!">
            <button
              type="button"
              aria-label={`One ${label} less`}
              disabled={value === 0}
              onClick={() => onChange(value - 1)}
              className="grid size-9 place-content-center text-app-text hover:bg-app-surface-secondary disabled:opacity-30"
            >
              <Minus className="size-4" />
            </button>
            <span className="w-10 text-center text-sm font-semibold text-app-text tabular-nums" aria-live="polite">
              {value}
            </span>
            <button
              type="button"
              aria-label={`One more ${label}`}
              disabled={value >= MAX_USERS}
              onClick={() => onChange(value + 1)}
              className="grid size-9 place-content-center text-app-text hover:bg-app-surface-secondary disabled:opacity-30"
            >
              <Plus className="size-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
