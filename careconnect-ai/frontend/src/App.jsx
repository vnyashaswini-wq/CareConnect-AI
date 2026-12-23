import React, { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';
import { RealtimeProvider } from './context/RealtimeContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatbotWidget from './components/ChatbotWidget';
import LandingPage from './pages/LandingPage';
import PatientPortal from './pages/PatientPortal';
import AssessmentResult from './pages/AssessmentResult';
import DoctorDashboard from './pages/DoctorDashboard';
import AlertsPage from './pages/AlertsPage';
import AboutPage from './pages/AboutPage';

export default function App() {
  const [chatExternalOpen, setChatExternalOpen] = useState(false);

  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
            <RealtimeProvider>
              <div className="min-h-screen flex flex-col">
                <Navbar />
                <div className="flex-1">
                  <Routes>
                    <Route
                      path="/"
                      element={<LandingPage onOpenChat={() => setChatExternalOpen(true)} />}
                    />
                    <Route path="/patient" element={<PatientPortal />} />
                    <Route path="/assessments/:id" element={<AssessmentResult />} />
                    <Route path="/dashboard" element={<DoctorDashboard />} />
                    <Route path="/alerts" element={<AlertsPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route
                      path="*"
                      element={<LandingPage onOpenChat={() => setChatExternalOpen(true)} />}
                    />
                  </Routes>
                </div>
                <Footer />
                <ChatbotWidget
                  externalOpen={chatExternalOpen}
                  onExternalClose={() => setChatExternalOpen(false)}
                />
              </div>
            </RealtimeProvider>
          </ToastProvider>
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
