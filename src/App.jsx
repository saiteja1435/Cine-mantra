import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import BrowsePage from './pages/BrowsePage';
import MovieDetailPage from './pages/MovieDetailPage';
import WebSeriesPage from './pages/WebSeriesPage';
import WebSeriesDetailPage from './pages/WebSeriesDetailPage';
import SearchPage from './pages/SearchPage';
import WatchlistPage from './pages/WatchlistPage';
import CalendarPage from './pages/CalendarPage';
import CelebritiesPage from './pages/CelebritiesPage';
import PersonPage from './pages/PersonPage';
import BookingPage from './pages/BookingPage';
import MyBookingsPage from './pages/MyBookingsPage';
import ProfilePage from './pages/ProfilePage';
import OfflinePage from './pages/OfflinePage';

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/offline" element={<OfflinePage />} />
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/movies"
                element={
                  <BrowsePage
                    apiUrl="/api/movies/popular"
                    title="Movies"
                    subtitle="All-time crowd favourites"
                    icon="🎬"
                  />
                }
              />
              <Route
                path="/trending"
                element={
                  <BrowsePage
                    apiUrl="/api/movies/trending"
                    title="Trending"
                    subtitle="Most watched movies right now"
                    icon="🔥"
                  />
                }
              />
              <Route
                path="/new-releases"
                element={
                  <BrowsePage
                    apiUrl="/api/movies/now-playing"
                    title="New Releases"
                    subtitle="Latest movies in theatres"
                    icon="🆕"
                  />
                }
              />
              <Route
                path="/top-rated"
                element={
                  <BrowsePage
                    apiUrl="/api/movies/top-rated"
                    title="Top Rated"
                    subtitle="Critically acclaimed cinema"
                    icon="⭐"
                  />
                }
              />
              <Route
                path="/upcoming"
                element={
                  <BrowsePage
                    apiUrl="/api/movies/upcoming"
                    title="Upcoming"
                    subtitle="New & upcoming releases"
                    icon="📅"
                  />
                }
              />
              <Route
                path="/genres"
                element={
                  <BrowsePage
                    apiUrl="/api/movies/genre/28"
                    title="Genres"
                    subtitle="Browse action movies by language"
                    icon="🎭"
                  />
                }
              />
              <Route
                path="/ott"
                element={
                  <BrowsePage
                    apiUrl="/api/ott/trending"
                    title="OTT Trending"
                    subtitle="Netflix · Prime · Hotstar · Aha"
                    icon="📺"
                  />
                }
              />
              <Route path="/movie/:movieId" element={<MovieDetailPage />} />
              <Route path="/webseries" element={<WebSeriesPage />} />
              <Route path="/webseries/:tvId" element={<WebSeriesDetailPage />} />
              <Route path="/webseries_detail/:tvId" element={<WebSeriesDetailPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/watchlist" element={<WatchlistPage />} />
              <Route path="/history" element={<WatchlistPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/celebrities" element={<CelebritiesPage />} />
              <Route path="/person/:personId" element={<PersonPage />} />
              <Route path="/book/:movieId" element={<BookingPage />} />
              <Route path="/my-bookings" element={<MyBookingsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </AuthProvider>
  );
}
