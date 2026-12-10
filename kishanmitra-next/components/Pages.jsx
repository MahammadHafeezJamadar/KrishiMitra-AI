'use client';
import { HomePage } from './pages/HomePage';
import { DetectPage } from './pages/DetectPage';
import { DashboardPage } from './pages/DashboardPage';
import { DecisionPage } from './pages/DecisionPage';
import { WeatherPage } from './pages/WeatherPage';
import { MandiPage } from './pages/MandiPage';
import { CropCalendarPage } from './pages/CropCalendarPage';
import { FarmEconomicsPage } from './pages/FarmEconomicsPage';
import { FarmerSupportPage } from './pages/FarmerSupportPage';
import { StorePage } from './pages/StorePage';
import { ChatbotPage } from './pages/ChatbotPage';
import {
  ProfilePage,
  SettingsPage,
  AlertsPage,
  AdminPage,
} from './pages/AccountPages';

export function Home() {
  return <HomePage />;
}

export function ToolPage({ section }) {
  switch (section) {
    case 'detect':
      return <DetectPage live={false} />;
    case 'live':
      return <DetectPage live={true} />;
    case 'dashboard':
      return <DashboardPage />;
    case 'decision':
      return <DecisionPage />;
    case 'weather':
      return <WeatherPage />;
    case 'mandi':
      return <MandiPage />;
    case 'crop-calendar':
      return <CropCalendarPage />;
    case 'farm-economics':
      return <FarmEconomicsPage initialTab="profit" />;
    case 'profit-tracker':
      return <FarmEconomicsPage initialTab="profit" />;
    case 'sell-strategy':
      return <FarmEconomicsPage initialTab="sell" />;
    case 'farmer-support':
      return <FarmerSupportPage initialTab="schemes" />;
    case 'govt-schemes':
      return <FarmerSupportPage initialTab="schemes" />;
    case 'experts':
      return <FarmerSupportPage initialTab="assistance" />;
    case 'store':
      return <StorePage />;
    case 'chatbot':
      return <ChatbotPage />;
    case 'profile':
      return <ProfilePage isLogin={false} />;
    case 'login':
      return <ProfilePage isLogin={true} />;
    case 'settings':
      return <SettingsPage />;
    case 'alerts':
      return <AlertsPage />;
    case 'admin':
      return <AdminPage />;
    default:
      return <HomePage />;
  }
}
