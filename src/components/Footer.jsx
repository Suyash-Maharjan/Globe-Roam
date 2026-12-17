
import { Link } from "react-router-dom";
import { Mail, ArrowUp } from "lucide-react";
import { useAuth } from "../auth";

function Footer() {
  const { user } = useAuth();

  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            GLOBE<span>ROAM.</span>
          </Link>
          <p>
            Discover Nepal: Himalayan trails, ancient cities, jungle
            and lakes, with stories from people who have been there.
          </p>
        </div>

        <div className="footer-navigation">
          <h3>Explore</h3>
          <Link to="/">Home</Link>
          <Link to="/destinations">Destinations</Link>
          <Link to="/planner">Plan a Trip</Link>
          <Link to="/book">Flights, Buses &amp; Hotels</Link>
          <Link to="/blog">Travel Blog</Link>
          <Link to="/contact">Contact Us</Link>
        </div>

        {!user && (
          <div className="footer-navigation">
            <h3>Account</h3>
            <Link to="/login">Login</Link>
            <Link to="/signup">Create Account</Link>
          </div>
        )}

        <div className="footer-social">
          <h3>Stay Connected</h3>
          <p>Questions about Nepal travel? Get in touch.</p>
          <div className="social-icons">
          
            <a href="mailto:hello@globeroam.com" aria-label="Email">
              <Mail />
            </a>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© 2026 Globe Roam. All rights reserved. Destination photos from Wikipedia / Wikimedia Commons contributors.</p>
        <button
          type="button"
          className="back-to-top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          Back to top <ArrowUp size={15} />
        </button>
      </div>
    </footer>
  );
}

export default Footer;
