import styles from './hero-background-video.module.css';

export function HeroBrandAnimation() {
  return (
    <div className={`${styles.background} hero-background-video`} aria-hidden="true">
      <video className={styles.video} autoPlay muted loop playsInline preload="metadata" poster="/homepage-hero.png">
        <source src="/hero-campaign.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
