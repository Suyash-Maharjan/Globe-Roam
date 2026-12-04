
import {
  ArrowRight,
  Globe,
  Leaf,
  Heart
} from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "../components/Reveal";

function Home() {
  return (
    <>
      {/* HERO SECTION */}
      <section className="hero">
        <div className="hero-content">
          <p className="eyebrow">
            THE WORLD IS YOURS TO DISCOVER
          </p>

          <h1>
            Find Your <br />
            Own Way <br />
            <span>Out There.</span>
          </h1>

          <p className="hero-description">
            Beyond familiar paths lie extraordinary places,
            unforgettable experiences and stories waiting to be lived.
          </p>

          <Link to="/destinations" className="primary-btn">
            Discover Destinations <ArrowRight size={18} />
          </Link>

          <div className="hero-note">
            <span></span>
            CURATED INSPIRATION FOR THE CURIOUS TRAVELLER
          </div>
        </div>
      </section>

      {/* INTRODUCTION */}
      <Reveal>
        <section className="intro section">
          <p className="eyebrow">WELCOME TO GLOBE ROAM</p>

          <h2>
            The world is waiting. <span>Go explore.</span>
          </h2>

          <p>
            At Globe Roam, we believe travelling is more than just visiting
            places. It's about experiencing different cultures, meeting new
            people and creating unforgettable memories along the way.
          </p>
        </section>
      </Reveal>

      {/* MISSION AND VISION */}
      <Reveal>
        <section className="mission-section">
          <div className="mission-image"></div>

          <div className="mission-content">
            <p className="eyebrow">OUR PURPOSE</p>
            <h2>Making every journey <span>meaningful.</span></h2>

            <h3>Our Mission</h3>
            <p>
              To inspire people to explore the world responsibly while
              encouraging cultural exchange and meaningful connections.
            </p>

            <h3>Our Vision</h3>
            <p>
              To create a world where travel brings people closer,
              supports communities and helps preserve the beauty
              of our planet.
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
                the natural beauty of our destinations.
              </p>
            </div>

            <div className="value-card">
              <Heart size={34} />
              <h3>Community Building</h3>
              <p>
                Building meaningful relationships with local
                communities and fellow travellers.
              </p>
            </div>

            <div className="value-card">
              <Globe size={34} />
              <h3>Cultural Exchange</h3>
              <p>
                Discovering different traditions, lifestyles
                and perspectives through travel.
              </p>
            </div>
          </div>
        </section>
      </Reveal>
    </>
  );
}

export default Home;
