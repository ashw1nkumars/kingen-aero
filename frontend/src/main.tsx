import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import App from "./App";
import { Landing } from "./pages/Landing";
import "./styles/app.css";

// Two routes: the marketing landing at "/" and the existing editor at
// "/editor". nginx serves an SPA fallback in production so deep links resolve.
const router = createBrowserRouter([
  { path: "/", element: <Landing /> },
  { path: "/editor", element: <App /> },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
