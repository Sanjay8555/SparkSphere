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
            Search arXiv, IEEE papers, Semantic Scholar, GitHub repositories, and Patents in parallel — save findings straight to your ideas.
          </p>
        </div>
      </div>

      <IdeaExplorerPanel availableIdeas={myIdeas} />
    </div>
  );
}
