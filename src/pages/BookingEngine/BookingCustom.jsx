import { Navigate } from "react-router-dom";
import { PAGES, dashboardPath } from "../../routes/paths";

// The new booking engine takes its look (brand colour, logo, banner) from Engine settings, so
// the old colour page (nexon's engine colours) now opens there. Kept for old links and bookmarks.
const BookingCustom = () => <Navigate to={dashboardPath(PAGES.BOOKING_ENGINE_SETTINGS)} replace />;

export default BookingCustom;
