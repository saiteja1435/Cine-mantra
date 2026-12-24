export const PLACEHOLDER = '/static/images/placeholder.svg';
export const IMG_W185 = '/api/tmdb-img/w185';
export const IMG_W342 = '/api/tmdb-img/w342';
export const IMG_ORIG = '/api/tmdb-img/original';

export const GENRES = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

export const LANG_LABELS = {
  te: 'Telugu',
  hi: 'Hindi',
  en: 'English',
  ta: 'Tamil',
  ml: 'Malayalam',
  kn: 'Kannada',
  bn: 'Bengali',
  mr: 'Marathi',
};

export const LANG_OPTIONS = [
  { value: 'te', label: 'Telugu' },
  { value: 'hi', label: 'Hindi' },
  { value: 'en', label: 'English' },
  { value: 'ta', label: 'Tamil' },
  { value: 'ml', label: 'Malayalam' },
  { value: 'kn', label: 'Kannada' },
  { value: 'bn', label: 'Bengali' },
  { value: 'mr', label: 'Marathi' },
];

export const GENRE_API_MAP = {
  28: '/api/telugu/action',
  35: '/api/telugu/comedy',
  27: '/api/telugu/horror',
  10749: '/api/telugu/romance',
  53: '/api/telugu/thriller',
  80: '/api/telugu/crime',
  18: '/api/telugu/trending',
  10751: '/api/telugu/family',
  36: '/api/telugu/historical',
};

export const SURPRISE_POOLS = [
  '/api/movies/trending?lang=te', '/api/movies/popular?lang=te', '/api/movies/top-rated?lang=te',
  '/api/movies/upcoming?lang=te', '/api/movies/now-playing?lang=te', '/api/movies/classics?lang=te',
  '/api/movies/genre/28?lang=te', '/api/movies/genre/35?lang=te', '/api/movies/genre/53?lang=te',
  '/api/movies/genre/27?lang=te', '/api/movies/genre/10749?lang=te', '/api/movies/genre/80?lang=te',
  '/api/movies/genre/18?lang=te', '/api/movies/genre/10751?lang=te', '/api/movies/genre/36?lang=te',
  '/api/movies/trending?lang=hi', '/api/movies/popular?lang=hi', '/api/movies/top-rated?lang=hi',
  '/api/movies/upcoming?lang=hi', '/api/movies/classics?lang=hi', '/api/movies/genre/28?lang=hi',
  '/api/movies/genre/35?lang=hi', '/api/movies/genre/53?lang=hi', '/api/movies/genre/10749?lang=hi',
  '/api/movies/genre/27?lang=hi', '/api/movies/genre/80?lang=hi',
  '/api/movies/trending?lang=ta', '/api/movies/popular?lang=ta', '/api/movies/top-rated?lang=ta',
  '/api/movies/upcoming?lang=ta', '/api/movies/classics?lang=ta', '/api/movies/genre/28?lang=ta',
  '/api/movies/genre/35?lang=ta', '/api/movies/genre/53?lang=ta', '/api/movies/genre/10749?lang=ta',
  '/api/movies/trending?lang=ml', '/api/movies/popular?lang=ml', '/api/movies/top-rated?lang=ml',
  '/api/movies/classics?lang=ml', '/api/movies/genre/28?lang=ml', '/api/movies/genre/18?lang=ml',
  '/api/movies/trending?lang=kn', '/api/movies/popular?lang=kn', '/api/movies/top-rated?lang=kn',
  '/api/movies/classics?lang=kn', '/api/movies/genre/28?lang=kn',
  '/api/movies/trending?lang=en', '/api/movies/popular?lang=en', '/api/movies/top-rated?lang=en',
  '/api/movies/upcoming?lang=en', '/api/movies/now-playing?lang=en', '/api/movies/genre/28?lang=en',
  '/api/movies/genre/35?lang=en', '/api/movies/genre/27?lang=en', '/api/movies/genre/878?lang=en',
  '/api/movies/genre/53?lang=en', '/api/movies/genre/10749?lang=en', '/api/movies/genre/80?lang=en',
  '/api/movies/genre/14?lang=en',
  '/api/movies/web-series?lang=te', '/api/movies/web-series?lang=hi', '/api/movies/web-series?lang=en',
  '/api/movies/web-series?lang=ta', '/api/movies/web-series?lang=ml', '/api/movies/web-series?lang=kn',
  '/api/telugu/web-series/top-rated', '/api/telugu/web-series/new', '/api/telugu/web-series/crime',
  '/api/telugu/web-series/thriller', '/api/telugu/web-series/drama', '/api/telugu/web-series/comedy',
  '/api/telugu/web-series/romance', '/api/telugu/web-series/action',
  '/api/telugu/classics', '/api/telugu/action', '/api/telugu/thriller', '/api/telugu/crime',
  '/api/telugu/horror', '/api/telugu/romance', '/api/telugu/comedy', '/api/telugu/family',
  '/api/telugu/historical', '/api/ott/trending',
  '/api/movies/trending?lang=bn', '/api/movies/popular?lang=bn',
  '/api/movies/trending?lang=mr', '/api/movies/popular?lang=mr',
];

export const LANG_CELEBS = {
  te: {
    heroes: ['Prabhas', 'Mahesh Babu', 'Allu Arjun', 'Jr NTR', 'Ram Charan', 'Vijay Deverakonda', 'Nani', 'Ravi Teja', 'Chiranjeevi', 'Balakrishna', 'Venkatesh', 'Nagarjuna', 'Rana Daggubati', 'Sai Dharam Tej', 'Sharwanand'],
    heroines: ['Samantha Ruth Prabhu', 'Rashmika Mandanna', 'Pooja Hegde', 'Kajal Aggarwal', 'Anushka Shetty', 'Tamannaah Bhatia', 'Nayanthara', 'Shruti Haasan', 'Keerthy Suresh', 'Sai Pallavi', 'Rakul Preet Singh', 'Trisha Krishnan', 'Ritu Varma', 'Nabha Natesh', 'Krithi Shetty'],
    directors: ['S. S. Rajamouli', 'Trivikram Srinivas', 'Sukumar', 'Koratala Siva', 'Boyapati Srinu', 'Harish Shankar', 'Vamshi Paidipally', 'Anil Ravipudi', 'Sandeep Reddy Vanga', 'Prashanth Neel', 'Nag Ashwin', 'Chandoo Mondeti', 'Maruthi', 'Teja', 'Puri Jagannadh'],
    singers: ['S. P. Balasubrahmanyam', 'Sid Sriram', 'Anurag Kulkarni', 'Armaan Malik', 'Shreya Ghoshal', 'Sunitha Upadrashta', 'Karthik', 'Haricharan', 'Rahul Sipligunj', 'Geetha Madhuri', 'Kaala Bhairava', 'Hemachandra', 'Pranavi Athreyaa', 'Ramya Behara', 'Yazin Nizar'],
  },
  hi: {
    heroes: ['Shah Rukh Khan', 'Salman Khan', 'Aamir Khan', 'Hrithik Roshan', 'Ranbir Kapoor', 'Ranveer Singh', 'Akshay Kumar', 'Varun Dhawan', 'Tiger Shroff', 'Ayushmann Khurrana', 'Vicky Kaushal', 'Kartik Aaryan', 'Shahid Kapoor', 'Pankaj Tripathi', 'Nawazuddin Siddiqui'],
    heroines: ['Deepika Padukone', 'Alia Bhatt', 'Priyanka Chopra', 'Katrina Kaif', 'Kareena Kapoor', 'Anushka Sharma', 'Kangana Ranaut', 'Vidya Balan', 'Taapsee Pannu', 'Kriti Sanon', 'Sara Ali Khan', 'Janhvi Kapoor', 'Shraddha Kapoor', 'Kiara Advani', 'Disha Patani'],
    directors: ['Sanjay Leela Bhansali', 'Rajkumar Hirani', 'Zoya Akhtar', 'Anurag Kashyap', 'Kabir Khan', 'Rohit Shetty', 'Karan Johar', 'Imtiaz Ali', 'Vishal Bhardwaj', 'Shoojit Sircar', 'Nitesh Tiwari', 'Aanand L Rai', 'Sriram Raghavan', 'Vikramaditya Motwane', 'Luv Ranjan'],
    singers: ['Arijit Singh', 'Sonu Nigam', 'Kumar Sanu', 'Udit Narayan', 'Shreya Ghoshal', 'Lata Mangeshkar', 'Asha Bhosle', 'Neha Kakkar', 'Armaan Malik', 'Jubin Nautiyal', 'Darshan Raval', 'Atif Aslam', 'Sunidhi Chauhan', 'Shaan', 'KK'],
  },
  ta: {
    heroes: ['Rajinikanth', 'Kamal Haasan', 'Vijay', 'Ajith Kumar', 'Suriya', 'Vikram', 'Dhanush', 'Sivakarthikeyan', 'Vijay Sethupathi', 'Karthi', 'Jayam Ravi', 'Vishal', 'Arya', 'STR', 'Jiiva'],
    heroines: ['Nayanthara', 'Trisha Krishnan', 'Samantha Ruth Prabhu', 'Tamannaah Bhatia', 'Keerthy Suresh', 'Sai Pallavi', 'Jyotika', 'Aishwarya Rajesh', 'Hansika Motwani', 'Shruti Haasan', 'Kajal Aggarwal', 'Anushka Shetty', 'Radhika Apte', 'Aditi Rao Hydari', 'Pooja Hegde'],
    directors: ['Mani Ratnam', 'Shankar', 'Lokesh Kanagaraj', 'Pa. Ranjith', 'Vetrimaaran', 'Atlee', 'AR Murugadoss', 'Selvaraghavan', 'Bala', 'Vijay Milton', 'Karthik Subbaraj', 'Nelson Dilipkumar', 'Siva', 'Linguswamy', 'Rajesh M'],
    singers: ['AR Rahman', 'SPB', 'Hariharan', 'Unni Krishnan', 'Sid Sriram', 'Anirudh Ravichander', 'Yuvan Shankar Raja', 'Haricharan', 'Karthik', 'Benny Dayal', 'Vijay Prakash', 'Chinmayi', 'Shreya Ghoshal', 'Nithyasree Mahadevan', 'Bombay Jayashri'],
  },
  ml: {
    heroes: ['Mohanlal', 'Mammootty', 'Dulquer Salmaan', 'Fahadh Faasil', 'Prithviraj Sukumaran', 'Nivin Pauly', 'Tovino Thomas', 'Jayasurya', 'Asif Ali', 'Unni Mukundan', 'Shane Nigam', 'Roshan Mathew', 'Soubin Shahir', 'Biju Menon', 'Indrajith Sukumaran'],
    heroines: ['Manju Warrier', 'Shobana', 'Revathy', 'Parvathy Thiruvothu', 'Nazriya Nazim', 'Nithya Menen', 'Aishwarya Lekshmi', 'Anna Ben', 'Aparna Balamurali', 'Nimisha Sajayan', 'Keerthy Suresh', 'Samyuktha Menon', 'Malavika Mohanan', 'Rima Kallingal', 'Meera Jasmine'],
    directors: ['Priyadarshan', 'Lal Jose', 'Jeethu Joseph', 'Dileesh Pothan', 'Lijo Jose Pellissery', 'Aashiq Abu', 'Rajeev Ravi', 'Shyamaprasad', 'Vineeth Sreenivasan', 'Alphonse Puthren', 'Martin Prakkat', 'Midhun Manuel Thomas', 'Anjali Menon', 'Sidharth Siva', 'Sachy'],
    singers: ['KJ Yesudas', 'MG Sreekumar', 'Sujatha Mohan', 'Shreya Ghoshal', 'Vijay Yesudas', 'Haricharan', 'Unni Menon', 'Rimi Tomy', 'Swetha Mohan', 'Najim Arshad', 'Vineeth Sreenivasan', 'Sid Sriram', 'Kester', 'Benny Dayal', 'Shankar Mahadevan'],
  },
  kn: {
    heroes: ['Darshan', 'Sudeep', 'Yash', 'Puneeth Rajkumar', 'Shiva Rajkumar', 'Upendra', 'Ganesh', 'Rakshit Shetty', 'Rishab Shetty', 'Dhananjay', 'Srimurali', 'Duniya Vijay', 'Challenging Star Darshan', 'Prajwal Devaraj', 'Chiranjeevi Sarja'],
    heroines: ['Ramya', 'Rachita Ram', 'Deepa Sannidhi', 'Srinidhi Shetty', 'Ragini Dwivedi', 'Aindrita Ray', 'Haripriya', 'Amulya', 'Nidhi Subbaiah', 'Aditi Prabhudeva', 'Rukmini Vasanth', 'Shalini Pandey', 'Nabha Natesh', 'Manvitha Harish', 'Bhavana'],
    directors: ['Pawan Kumar', 'Rishab Shetty', 'Raj B Shetty', 'Hemanth Rao', 'Narthan', 'Suri', 'Yogaraj Bhat', 'Gurudath', 'Shashank', 'Mansore', 'Girish Kasaravalli', 'P Sheshadri', 'Tharun Kishore Sudhir', 'Prashant Neel', 'Chethan Kumar'],
    singers: ['SP Balasubrahmanyam', 'Rajesh Krishnan', 'Sonu Nigam', 'Shreya Ghoshal', 'Armaan Malik', 'Vijay Prakash', 'Anuradha Bhat', 'Tippu', 'Ranjith', 'Vasuki Vaibhav', 'Hamsalekha', 'Mano', 'Udit Narayan', 'Karthik', 'Haricharan'],
  },
  en: {
    heroes: ['Tom Hanks', 'Leonardo DiCaprio', 'Brad Pitt', 'Robert Downey Jr', 'Chris Evans', 'Dwayne Johnson', 'Ryan Reynolds', 'Tom Cruise', 'Will Smith', 'Denzel Washington', 'Morgan Freeman', 'Johnny Depp', 'Matt Damon', 'Christian Bale', 'Hugh Jackman'],
    heroines: ['Meryl Streep', 'Cate Blanchett', 'Natalie Portman', 'Scarlett Johansson', 'Jennifer Lawrence', 'Emma Stone', 'Angelina Jolie', 'Julia Roberts', 'Anne Hathaway', 'Charlize Theron', 'Sandra Bullock', 'Viola Davis', 'Amy Adams', 'Jessica Chastain', 'Margot Robbie'],
    directors: ['Christopher Nolan', 'Steven Spielberg', 'Martin Scorsese', 'James Cameron', 'Ridley Scott', 'David Fincher', 'Denis Villeneuve', 'Quentin Tarantino', 'Peter Jackson', 'Wes Anderson', 'Guillermo del Toro', 'Darren Aronofsky', 'Paul Thomas Anderson', 'Coen Brothers', 'Zack Snyder'],
    singers: ['Ed Sheeran', 'Adele', 'Taylor Swift', 'Beyonce', 'Bruno Mars', 'The Weeknd', 'Billie Eilish', 'Harry Styles', 'Dua Lipa', 'Ariana Grande', 'Justin Bieber', 'Rihanna', 'Lady Gaga', 'Coldplay', 'Eminem'],
  },
};

export const CM_KEYS = {
  watchlist: 'cm-watchlist',
  favorites: 'cm-favorites',
  history: 'cm-history',
  genreHistory: 'cm-genre-history',
  movieCache: 'cm-movie-cache',
  theme: 'cm-theme',
  lang: 'cm-lang',
  sidebarCollapsed: 'cm-sidebar-collapsed',
  splashDone: 'cm-splash-done',
  pwaDismissed: 'pwa-dismissed',
};

export function genreNames(ids = []) {
  return (ids || []).slice(0, 3).map((id) => GENRES[id] || '').filter(Boolean);
}

export function formatYear(dateStr) {
  return dateStr ? String(dateStr).slice(0, 4) : '—';
}

export function formatRating(vote) {
  return vote ? Number(vote).toFixed(1) : '—';
}

export function formatRuntime(m) {
  return m ? `${Math.floor(m / 60)}h ${m % 60}m` : '—';
}

export function formatDate(d, longMonth = false) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: longMonth ? 'long' : 'short',
    day: 'numeric',
  });
}

export function posterURL(item) {
  return item?.poster_url || item?.poster || item?.backdrop_url || PLACEHOLDER;
}

export function getTopGenres(n = 3) {
  try {
    const counts = JSON.parse(localStorage.getItem(CM_KEYS.genreHistory) || '{}');
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([id]) => Number(id));
  } catch {
    return [];
  }
}

export function trackGenres(genreIds) {
  if (!genreIds?.length) return;
  try {
    const counts = JSON.parse(localStorage.getItem(CM_KEYS.genreHistory) || '{}');
    genreIds.forEach((id) => {
      counts[id] = (counts[id] || 0) + 1;
    });
    localStorage.setItem(CM_KEYS.genreHistory, JSON.stringify(counts));
  } catch {
    // ignore
  }
}

export function cacheMovieForOffline(movie) {
  if (!movie?.id) return;
  try {
    const cache = JSON.parse(localStorage.getItem(CM_KEYS.movieCache) || '{}');
    cache[movie.id] = {
      id: movie.id,
      title: movie.title || movie.name || '',
      poster_url: movie.poster_url || '',
      backdrop_url: movie.backdrop_url || '',
      release_date: movie.release_date || movie.first_air_date || '',
      vote_average: movie.vote_average || 0,
      overview: (movie.overview || '').slice(0, 200),
      genre_ids: movie.genre_ids || [],
    };
    const keys = Object.keys(cache);
    if (keys.length > 50) delete cache[keys[0]];
    localStorage.setItem(CM_KEYS.movieCache, JSON.stringify(cache));
  } catch {
    // ignore
  }
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'CACHE_MOVIE',
      url: '/movie/' + movie.id,
      apiUrl: '/api/movie/' + movie.id,
    });
  }
}
