
import { ArrowRight, CalendarDays } from "lucide-react";

const posts = [
  {
    title: "Discovering the Beauty of Kyoto",
    date: "June 12, 2026",
    description: "Explore the peaceful temples, traditional streets and beautiful culture of Japan.",
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=900"
  },
  {
    title: "A Journey Through the Swiss Alps",
    date: "May 28, 2026",
    description: "Experience breathtaking mountain views and peaceful alpine villages.",
    image: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=900"
  },
  {
    title: "The Colourful Streets of Marrakech",
    date: "May 14, 2026",
    description: "Discover vibrant markets, beautiful architecture and Moroccan traditions.",
    image: "https://images.unsplash.com/photo-1489749798305-4fea3ae63d43?w=900"
  },
  {
    title: "Exploring the Beauty of Patagonia",
    date: "April 30, 2026",
    description: "A journey through glaciers, lakes and spectacular natural landscapes.",
    image: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=900"
  },
  {
    title: "A Weekend in Paris",
    date: "April 16, 2026",
    description: "Discover charming streets, famous landmarks and unforgettable city views.",
    image: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=900"
  },
  {
    title: "The Tropical Paradise of Palawan",
    date: "April 2, 2026",
    description: "Explore crystal-clear waters, beautiful beaches and tropical islands.",
    image: "https://images.unsplash.com/photo-1510414842594-a61c69b5ae57?w=900"
  }
];

function Blog() {
  return (
    <main className="blog-page">
      <section className="blog-hero">
        <p className="eyebrow">STORIES FROM AROUND THE WORLD</p>
        <h1>Travel Stories & <span>Inspiration.</span></h1>
        <p>
          Discover new places, travel experiences and stories
          that inspire your next adventure.
        </p>
      </section>

      <section className="blog-list section">
        <div className="blog-heading">
          <div>
            <p className="eyebrow">OUR JOURNAL</p>
            <h2>Latest <span>Stories</span></h2>
          </div>
        </div>

        <div className="blog-grid">
          {posts.map((post) => (
            <article className="blog-card" key={post.title}>
              <div className="blog-image">
                <img
                src={post.image}
                alt={post.title}
                loading="lazy"
                />
              </div>

              <div className="blog-info">
                <p className="blog-date">
                  <CalendarDays size={14} /> {post.date}
                </p>

                <h3>{post.title}</h3>
                <p>{post.description}</p>

                <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(post.title)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="blog-link"
                    >
                    Read More <ArrowRight size={16} />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default Blog;
