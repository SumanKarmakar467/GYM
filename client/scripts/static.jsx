import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import { AuthContext } from "../src/context/AuthContext";
import Home from "../src/pages/LandingPage";
import Login from "../src/pages/LoginPage";
import Register from "../src/pages/RegisterPage";
export function render(path) {
  const Page = { "/": Home, "/login": Login, "/register": Register }[path];
  return renderToString(
    <StaticRouter location={path}>
      <AuthContext.Provider value={{ loading: false, user: null }}>
        <Page />
      </AuthContext.Provider>
    </StaticRouter>,
  );
}
