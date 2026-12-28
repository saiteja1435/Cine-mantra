import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';

// Route-based code splitting for fast initial mobile load
const BrowsePage = lazy(() => import('./pages/BrowsePage'));
const MovieDetailPage = lazy(() => import('./pages/MovieDetailPage'));
const WebSeriesPage = lazy(() => import('./pages/WebSeriesPage'));
const WebSeriesDetailPage = lazy(() => import('./pages/WebSeriesDetailPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const WatchlistPage = lazy(() => import('./pages/WatchlistPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const CelebritiesPage = lazy(() => import('./pages/CelebritiesPage'));
const PersonPage = lazy(() => import('./pages/PersonPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const OfflinePage = lazy(() => import('./pages/OfflinePage'));

function PageLoader() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '55vh' }}>
      <div className="sr-spinner-ring" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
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
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AppProvider>
    </AuthProvider>
  );
}
