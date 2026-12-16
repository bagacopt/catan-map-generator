import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

const start = (saved) => createRoot(document.getElementById('root')).render(<App saved={saved} />);
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data ?? {});
