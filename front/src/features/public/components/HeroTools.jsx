import { useEffect, useRef } from 'react';
import drill from '../../../assets/drill.webp';
import circularSaw from '../../../assets/circular-saw.webp';
import hammer from '../../../assets/hammer.webp';
import wrench from '../../../assets/wrench.webp';
import pliers from '../../../assets/pliers.webp';
import tape from '../../../assets/measuring-tape.webp';
import sander from '../../../assets/orbital-sander.webp';
import grinder from '../../../assets/angle-grinder.webp';
import level from '../../../assets/spirit-level.webp';
import handSaw from '../../../assets/hand-saw.webp';
import flathead from '../../../assets/screwdriver-flathead.webp';
import phillips from '../../../assets/screwdriver-phillips.webp';
import './HeroTools.css';

const tools = [
    { image: drill,        name: 'perceuse',    width: 333, height: 344, at: [26, 48], size: 35, angle: -14, drift: [-33, 125], lift: [22, -24], duration: 6.6 },
    { image: circularSaw,  name: 'scie',        width: 395, height: 338, at: [64, 43], size: 38, angle: 9,   drift: [34, 106],   lift: [-24, -20], duration: 7.2 },
    { image: hammer,       name: 'marteau',     width: 348, height: 405, at: [31, 15], size: 19, angle: -28, drift: [-24, 80],   lift: [17, -16], duration: 7.9 },
    { image: wrench,       name: 'clé',         width: 225, height: 376, at: [56, 13], size: 12, angle: 33,  drift: [19, 96],    lift: [-16, -19], duration: 6.2 },
    { image: pliers,       name: 'pince',       width: 215, height: 389, at: [80, 19], size: 11, angle: 24,  drift: [39, 73],    lift: [-20, -18], duration: 8.1 },
    { image: tape,         name: 'mètre',       width: 298, height: 242, at: [83, 66], size: 16, angle: 12,  drift: [26, 134],   lift: [-20, -18], duration: 7.1 },
    { image: sander,       name: 'ponceuse',    width: 329, height: 308, at: [17, 77], size: 17, angle: -9,  drift: [-20, 97],   lift: [19, -20], duration: 8.0 },
    { image: grinder,      name: 'meuleuse',    width: 410, height: 263, at: [48, 73], size: 27, angle: -16, drift: [28, 145],   lift: [15, -22], duration: 6.9 },
    { image: level,        name: 'niveau',      width: 520, height: 88,  at: [71, 84], size: 26, angle: -26, drift: [47, 92],    lift: [-17, -20], duration: 7.9 },
    { image: handSaw,      name: 'scie-main',   width: 520, height: 148, at: [37, 91], size: 28, angle: 13,  drift: [-15, 91],  lift: [18, -16], duration: 7.4 },
    { image: flathead,     name: 'tournevis',   width: 200, height: 407, at: [10, 24], size: 8,  angle: -19, drift: [-26, 100],  lift: [12, -18], duration: 6.4 },
    { image: phillips,     name: 'cruciforme',  width: 189, height: 391, at: [91, 36], size: 7,  angle: 23,  drift: [24, 115],  lift: [-15, -16], duration: 7.1 },
];

export default function HeroTools() {
    const scene = useRef(null);

    useEffect(() => {
        const stage = scene.current;
        const hero = stage.closest('.hero');
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frame = 0;

        function update() {
            frame = 0;
            if (motion.matches) {
                stage.style.setProperty('--scene-progress', '0');
                return;
            }
            const { top, height } = hero.getBoundingClientRect();
            const progress = Math.max(0, Math.min(1, -top / Math.max(height, 1)));
            stage.style.setProperty('--scene-progress', progress.toFixed(3));
        }

        function schedule() {
            if (!frame) frame = window.requestAnimationFrame(update);
        }

        update();
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        motion.addEventListener('change', schedule);
        return () => {
            window.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            motion.removeEventListener('change', schedule);
            if (frame) window.cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <div className="hero-tools" ref={scene} aria-hidden="true">
            {tools.map(({ image, name, width, height, at, size, angle, drift, lift, duration }, index) => (
                <div className="hero-tool" key={name} data-tool={name} style={{
                    '--tool-left': `${at[0]}%`, '--tool-top': `${at[1]}%`, '--tool-size': `${size}%`,
                    '--tool-angle': `${angle}deg`, '--tool-drift-x': `${drift[0]}px`, '--tool-drift-y': `${drift[1]}px`,
                    '--tool-lift-x': `${lift[0]}px`, '--tool-lift-y': `${lift[1]}px`,
                    '--tool-duration': `${duration}s`, '--tool-delay': `${-index * .67}s`,
                }}>
                    <div className="hero-tool__lift">
                        <img className="hero-tool__image" src={image} alt="" width={width} height={height} draggable="false" />
                    </div>
                </div>
            ))}
        </div>
    );
}
