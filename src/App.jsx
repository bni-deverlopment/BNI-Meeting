import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuthProvider } from './lib/auth';
import Home from './pages/Home';
import Book from './pages/Book';
import Dashboard from './pages/Dashboard';
import Calendar from './pages/Calendar';
import Gallery from './pages/Gallery';
import Display from './pages/Display';
import Admin from './pages/Admin';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route index element={<Home />} />
          <Route path="book" element={<Book />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="gallery" element={<Gallery />} />
          <Route path="display/:roomId" element={<Display />} />
          <Route path="display" element={<Display />} />
          <Route path="admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
