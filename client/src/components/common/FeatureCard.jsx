function FeatureCard({ title, description, icon }) {
  return (
    <article className="feature-card flex h-full min-w-0 flex-col p-5 sm:p-6">
      {icon && <figure className="feature-icon-wrapper">{icon}</figure>}
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  );
}

export default FeatureCard;
