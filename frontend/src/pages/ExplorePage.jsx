/**
 * Standalone Multi-Source Explorer Page (Module 3)
 */
import { useEffect, useState } from 'react';
import api from '../api/client';
import IdeaExplorerPanel from '../components/IdeaExplorerPanel';

export default function ExplorePage() {
  const [myIdeas, setMyIdeas] = useState([]);

  useEffect(() => {
    api
      .get('/ideas?mine=true&limit=50')
      .then(({ data }) => setMyIdeas(data.ideas || []))
      .catch(() => {});
  }, []);

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Multi-Source Research Explorer</h1>
          <p className="page-subtitle">
            Explore 9 free sources in parallel: arXiv, IEEE papers, Semantic Scholar, Hacker News, Wikipedia, Patents, GitHub repos, Hugging Face Datasets, and AI Models.
          </p>
        </div>
      </div>

      <IdeaExplorerPanel availableIdeas={myIdeas} />
    </div>
  );
}
