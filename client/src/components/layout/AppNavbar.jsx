import { useLocation } from "react-router-dom";
import Navbar from "../Navbar";

const AppNavbar = () => (useLocation().pathname.startsWith("/customer/") ? null : <Navbar />);

export default AppNavbar;
