
import { useState } from "react";
import { Mail, MapPin, Send } from "lucide-react";

export default function Contact() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    setSubmitted(true);
    setForm({ name: "", email: "", subject: "", message: "" });
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setSubmitted(false);
  }

  return (
    <main className="contact-page">
      <section className="contact-hero">
        <p>WE'D LOVE TO HEAR FROM YOU</p>
        <h1>Let's Start a Conversation.</h1>
        <span>Questions, ideas, or travel plans? Send us a message.</span>
      </section>

      <section className="contact-content">
        <div className="contact-details">
          <h2>Get in touch</h2>
          <p>
            Have a question about a destination or need help planning your
            next adventure? We're here to help.
          </p>

          <div className="contact-detail">
            <Mail size={20} />
            <div>
              <strong>Email</strong>
              <p>hello@globeroam.com</p>
            </div>
          </div>

          <div className="contact-detail">
            <MapPin size={20} />
            <div>
              <strong>Location</strong>
              <p>Lalitpur, Nepal</p>
            </div>
          </div>
        </div>

        <form className="contact-form" onSubmit={handleSubmit}>
          <h2>Send us a message</h2>

          <label htmlFor="your-name">Your name</label>
          <input
          id="your-name"
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Enter your name"
                required
            />

          <label htmlFor="email-address">Email address</label>
          <input
          id="email-address"
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="Enter your email"
            required
          />

          <label htmlFor="subject">Subject</label>
          <input
          id="subject"
            name="subject"
            value={form.subject}
            onChange={handleChange}
            placeholder="What is this about?"
            required
          />

          <label htmlFor="message">Message</label>
          <textarea
          id="message"
            name="message"
            value={form.message}
            onChange={handleChange}
            placeholder="Write your message..."
            rows="5"
            required
          />

          <button type="submit">
            Send Message <Send size={16} />
          </button>

          {submitted && (
            <p className="form-success">
              Thanks! Your message has been received in this demo.
            </p>
          )}
        </form>
      </section>
    </main>
  );
}
