import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';

function App() {
  return (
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
            <Route path="tournaments" element={<div className="p-4">Tournaments Page (Eklenecek)</div>} />
            <Route path="chat" element={<div className="p-4">Chat Page (Eklenecek)</div>} />
            <Route path="profile" element={<div className="p-4">Profile Page (Eklenecek)</div>} />
          </Route>
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
