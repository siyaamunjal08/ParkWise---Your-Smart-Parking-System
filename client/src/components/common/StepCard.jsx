function StepCard({ stepNumber, title, description }) {
  return (
    <article className="step-card flex h-full min-w-0 flex-col p-5 sm:p-6">
      <span className="step-num">{stepNumber}</span>
      <h3>{title}</h3>
      <p>{description}</p>
    </article>
  );
}

export default StepCard;
