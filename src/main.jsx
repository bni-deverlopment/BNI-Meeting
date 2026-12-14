import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/legacy.css';
import './styles/pages/dashboard.css';
import './styles/pages/calendar.css';
import './styles/pages/gallery.css';
import './styles/pages/display.css';
import './styles/pages/photo.css';
import App from './App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
