import Hero from '../components/Hero';
import EquipmentCategories from '../../catalogue/components/EquipmentCategories';

export default function Home() {
    return <div className="kt-home-page">
        <Hero />
        <EquipmentCategories />
    </div>;
}
