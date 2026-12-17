import {
  ArrowRight,
  Bed,
  Compass,
  Heart,
  Leaf,
  PenLine,
  Mountain,
} from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "../components/Reveal";
import DestinationCard from "../components/DestinationCard";
import { getDestination } from "../data/destinations";
import { useWikiImages } from "../hooks/useWikiImages";

const FEATURED = ["pokhara", "chitwan", "lumbini"].map(getDestination);
const REQUESTS = FEATURED.map((d) => ({ id: d.slug, title: d.wiki, query: `${d.name} Nepal`, image: d.image }));

function Home() {
  const images = useWikiImages(REQUESTS);

  return (
    <>
      {/* HERO SECTION */}
      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">
            NEPAL · THE HIMALAYA AND BEYOND
          </p>

          <h1>
            Find Your <br />
            Own Way <br />
            <span>Through Nepal.</span>
          </h1>

          <p className="hero-description">
            From Himalayan trails to ancient Newar cities and Terai jungle,
            discover places, plan your trip and read stories from fellow travellers.
          </p>

          <Link to="/destinations" className="primary-btn">
            Discover Destinations <ArrowRight size={18} />
          </Link>

          <div className="hero-note">
            <span></span>
            YOUR GUIDE TO TRAVEL IN NEPAL
          </div>
        </div>
      </section>

      {/* INTRODUCTION */}
      <Reveal>
        <section className="intro section">
          <p className="eyebrow">WELCOME TO GLOBE ROAM</p>

          <h2>
            One country, endless ways <span>to explore.</span>
          </h2>

          <p>
            Globe Roam is built around Nepal: from the temples of the
            Kathmandu Valley and the lakes of Pokhara to the trails of Everest and
            Annapurna. Browse destinations, plan an itinerary and find flights,
            buses and stays.
          </p>
        </section>
      </Reveal>

      {/* FEATURED DESTINATIONS */}
      <Reveal>
        <section className="home-featured section">
          <p className="eyebrow">FEATURED DESTINATIONS</p>
          <h2>Start with <span>these.</span></h2>
          <div className="destination-grid">
            {FEATURED.map((d) => (
              <DestinationCard key={d.slug} dest={d} image={images[d.slug]} />
            ))}
          </div>
          <Link to="/destinations" className="destination-link home-all-link">
            See all 14 destinations <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </Reveal>

      {/* WHAT YOU CAN DO */}
      <Reveal>
        <section className="values-section section">
          <p className="eyebrow">PLAN WITH GLOBE ROAM</p>
          <h2>Your journey, <span>three ways</span></h2>

          <div className="values">
            <Link to="/planner" className="value-card feature-link">
              <Compass size={34} />
              <h3>Plan a Trip</h3>
              <p>
                Choose your interests, budget and trip length and get a
                suggested itinerary for your destination.
              </p>
            </Link>

            <Link to="/book" className="value-card feature-link">
              <Bed size={34} />
              <h3>Flights, Buses &amp; Hotels</h3>
              <p>
                Enter your trip details and continue to a booking
                provider to compare and book.
              </p>
            </Link>

            <Link to="/blog" className="value-card feature-link">
              <PenLine size={34} />
              <h3>Share Your Story</h3>
              <p>
                Read travel guides and add your own Nepal story to the
                community.
              </p>
            </Link>
          </div>
        </section>
      </Reveal>

      {/* MISSION AND VISION */}
      <Reveal>
        <section className="mission-section">
          <div className="mission-image"></div>

          <div className="mission-content">
            <p className="eyebrow">OUR PURPOSE</p>
            <h2>Making every journey in Nepal <span>meaningful.</span></h2>

            <h3>Our Mission</h3>
            <p>
              To inspire people to explore Nepal responsibly while
              encouraging cultural exchange and meaningful connections.
            </p>

            <h3>Our Vision</h3>
            <p>
              To see travel in Nepal support local communities and help
              protect its mountains, forests and heritage.
            </p>
          </div>
        </section>
      </Reveal>

      {/* OUR VALUES */}
      <Reveal>
        <section className="values-section section">
          <p className="eyebrow">WHAT WE BELIEVE IN</p>
          <h2>Our Core <span>Values</span></h2>

          <div className="values">
            <div className="value-card">
              <Leaf size={34} />
              <h3>Sustainable Travel</h3>
              <p>
                Encouraging responsible tourism and protecting
                Nepal&apos;s natural beauty.
              </p>
            </div>

            <div className="value-card">
              <Heart size={34} />
              <h3>Community Building</h3>
              <p>
                Supporting homestays, local guides and the communities
                that welcome visitors.
              </p>
            </div>

            <div className="value-card">
              <Mountain size={34} />
              <h3>Cultural Respect</h3>
              <p>
                Learning about Nepal&apos;s many traditions, languages and
                faiths with curiosity and care.
              </p>
            </div>
          </div>
        </section>
      </Reveal>
    </>
  );
}

export default Home;
