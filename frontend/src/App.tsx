import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import ProtectedRoute from './components/ProtectedRoute';
import AndroidLayout from './layouts/AndroidLayout';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AndroidLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Home />} />
              <Route path="tournaments" element={<div className="p-4 text-[#1C1B1F]">Tournaments (Coming Soon)</div>} />
              <Route path="chat" element={<div className="p-4 text-[#1C1B1F]">Chat (Coming Soon)</div>} />
              <Route path="profile" element={<Profile />} />
            </Route>
          </Routes>
        </Router>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
