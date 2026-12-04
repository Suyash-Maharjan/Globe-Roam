import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <main className="notfound-page">
      <p className="eyebrow">ERROR 404</p>
      <h1>
        Looks like you're <span>off the map.</span>
      </h1>
      <p>The page you're looking for doesn't exist or has moved.</p>
      <Link to="/" className="primary-btn">
        Back to Home <ArrowRight size={18} />
      </Link>
    </main>
  );
}
