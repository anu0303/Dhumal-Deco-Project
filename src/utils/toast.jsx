import { toast as base } from "react-toastify";

// Pop-up messages ("toasts") in the style of modern websites:
// a short bold headline, and an optional softer line underneath.
//
//   toast.success("Booking cancelled")                       → one line
//   toast.success("Payment received", "Your receipt is on its way") → headline + detail
//   toast.success("Booking created. Pay in cash on the day") → split at the first ". " or " — "
//
// The same message is never shown twice at once (clicking a button twice won't stack copies).

// Browser network errors ("Failed to fetch", "NetworkError…") → plain words
const friendly = (text) =>
  typeof text === "string" && /failed to fetch|networkerror|load failed|unexpected token/i.test(text)
    ? "Please check your connection and try again"
    : text;

const split = (title, detail) => {
  if (friendly(title) !== title) [title, detail] = ["Something went wrong", friendly(title)];
  detail = friendly(detail);
  if (!title) title = "Something went wrong";
  if (detail || typeof title !== "string") return [title, detail];
  const m = title.match(/^(.+?)(?:\.\s+| — )(.+)$/);
  return m ? [m[1], m[2]] : [title.replace(/\.$/, ""), ""];
};

const Body = ({ title, detail }) => (
  <div className="min-w-0">
    <p className="font-semibold text-[14px] leading-snug text-ink">{title}</p>
    {detail ? <p className="text-[13px] leading-snug text-ink/60 mt-0.5">{detail.replace(/\.$/, "")}</p> : null}
  </div>
);

const show = (type) => (title, detail, options = {}) => {
  if (detail && typeof detail === "object") [options, detail] = [detail, ""];
  const [t, d] = split(title, detail);
  const toastId = options.toastId || `${type}:${t}:${d}`;
  if (base.isActive(toastId)) return toastId;
  return base[type](<Body title={t} detail={d} />, { ...options, toastId });
};

export const toast = {
  success: show("success"),
  error: show("error"),
  info: show("info"),
  warn: show("warn"),
  dismiss: base.dismiss,
};
