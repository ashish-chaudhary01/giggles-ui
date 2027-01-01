import { Navigate, Route, Routes } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import HomePage from "./pages/HomePage";
import { useAuthStore } from "./store/useAuthStore";
import { useEffect } from "react";
import { Toaster } from "react-hot-toast";
import ProfilePage from "./pages/ProfilePage";
import VideoCallProvider from "./components/VideoCallProvider";
import BrowserNotificationListener from "./components/BrowserNotificationListener";

function App() {
  const { authUser, checkAuth } = useAuthStore();
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);
  return (
    <>
      <VideoCallProvider>
        <BrowserNotificationListener />
        <Routes>
          <Route
            path="/"
            element={authUser ? <Navigate to={"/home"} /> : <LandingPage />}
          />
          <Route
            path="/home"
            element={authUser ? <HomePage /> : <Navigate to={"/"} />}
          />
          <Route
            path="/login"
            element={!authUser ? <LoginPage /> : <Navigate to={"/home"} />}
          />
          <Route
            path="/signup"
            element={!authUser ? <SignUpPage /> : <Navigate to={"/home"} />}
          />
          <Route
            path="/profile"
            element={authUser ? <ProfilePage /> : <Navigate to={"/home"} />}
          />
        </Routes>
      </VideoCallProvider>
      <Toaster />
    </>
  );
}

export default App;
