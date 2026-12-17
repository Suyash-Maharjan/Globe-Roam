import { Clock, Ticket, Lightbulb } from "lucide-react";
import SmartImage from "./SmartImage";
import { labelForInterest } from "../data/destinations";

export default function AttractionCard({ item, image, destName }) {
  return (
    <article className="attraction-card">
      <div className="attraction-image">
        <SmartImage src={image} alt={`${item.name}, ${destName}`} />
        <span className="attraction-kind">{item.kind === "activity" ? "Experience" : "Attraction"}</span>
      </div>
      <div className="attraction-body">
        <h3>{item.name}</h3>
        <p>{item.desc}</p>
        <ul className="attraction-facts">
          <li><Clock size={14} aria-hidden="true" /> {item.visit}</li>
          <li><Ticket size={14} aria-hidden="true" /> {item.fee}</li>
        </ul>
        <p className="attraction-tip">
          <Lightbulb size={14} aria-hidden="true" /> {item.tip}
        </p>
        <div className="chip-row">
          {item.tags.slice(0, 3).map((t) => (
            <span className="chip" key={t}>{labelForInterest(t)}</span>
          ))}
        </div>
      </div>
    </article>
  );
}
