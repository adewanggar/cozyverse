import { useEffect, useState } from 'react';
import { youtube, type PlayerState } from '../youtube/YouTubeController';
export function usePlayer(): PlayerState { const [s, set] = useState(youtube.state); useEffect(() => youtube.subscribe(set), []); return s; }
