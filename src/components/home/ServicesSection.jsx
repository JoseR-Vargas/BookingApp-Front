import Container from '../layout/Container.jsx';
import Button from '../ui/Button.jsx';
import SectionHeading from '../ui/SectionHeading.jsx';
import { useHomeTexts } from '../../hooks/useHomeTexts.js';
import ServiceDecoCard from './ServiceDecoCard.jsx';

export default function ServicesSection({ onReserve }) {
  const { servicesTitle, servicesSubtitle, cards, servicesButton } = useHomeTexts();

  return (
    <section
      id="servicios"
      aria-labelledby="servicios-heading"
      className="scroll-mt-16 bg-bg-secondary py-24 lte-md:py-16 lte-sm:py-12"
    >
      <Container>
        <SectionHeading
          id="servicios-heading"
          label="Nuestros Servicios"
          title={servicesTitle}
          subtitle={servicesSubtitle}
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {cards.map((card, index) => (
            // The three cards are fixed and two may share a title.
            <ServiceDecoCard key={index} {...card} />
          ))}
        </div>

        <div className="mt-12 text-center">
          <Button onClick={onReserve}>{servicesButton}</Button>
        </div>
      </Container>
    </section>
  );
}
