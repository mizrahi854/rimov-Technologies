import { createBrowserRouter } from "react-router-dom";
import { Layout } from "./pages/Layout";
import { Home } from "./pages/Home";
import { ProjectPage } from "./pages/ProjectPage";
import { ServicePage } from "./pages/ServicePage";
import { NotFound } from "./pages/NotFound";

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/work/:slug", element: <ProjectPage /> },
      { path: "/services/:slug", element: <ServicePage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
