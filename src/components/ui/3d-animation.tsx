"use client";

import React from "react";
import styles from "./3d-animation.module.css";

export interface PoemAnimationProps {
  poemHTML: string;
  boyImageUrl: string;
  backgroundImageUrl?: string;
  className?: string;
}

function RoomWalls({ poemHTML }: { poemHTML: string }) {
  return (
    <div className={styles.cube}>
      {/* Ceiling with receding luminous frames */}
      <div className={styles.ceiling}>
        <div className={styles.ceilingFrameOuter}>
          <div className={styles.ceilingFrameMid}>
            <div className={styles.ceilingFrameInner} />
          </div>
        </div>
      </div>

      {/* Glossy dark reflective grid floor */}
      <div className={styles.floor} />

      {/* Right Wall (text enters here) */}
      <div className={`${styles.wall} ${styles.rightWall}`}>
        <div className={styles.offsetRight}>
          <div className={styles.textTrack}>
            <div
              className={styles.poemText}
              dangerouslySetInnerHTML={{ __html: poemHTML }}
            />
            <div
              className={styles.poemText}
              dangerouslySetInnerHTML={{ __html: poemHTML }}
            />
          </div>
        </div>
      </div>

      {/* Back Wall (shifted by -1 room width) */}
      <div className={`${styles.wall} ${styles.backWall}`}>
        <div className={styles.offsetBack}>
          <div className={styles.textTrack}>
            <div
              className={styles.poemText}
              dangerouslySetInnerHTML={{ __html: poemHTML }}
            />
            <div
              className={styles.poemText}
              dangerouslySetInnerHTML={{ __html: poemHTML }}
            />
          </div>
        </div>
      </div>

      {/* Left Wall (shifted by -2 room widths) */}
      <div className={`${styles.wall} ${styles.leftWall}`}>
        <div className={styles.offsetLeft}>
          <div className={styles.textTrack}>
            <div
              className={styles.poemText}
              dangerouslySetInnerHTML={{ __html: poemHTML }}
            />
            <div
              className={styles.poemText}
              dangerouslySetInnerHTML={{ __html: poemHTML }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Renders the 5-surface 3D perspective gallery room with giant corner-wrapping
 * poem typography and the centered foreground couple silhouette.
 */
export const PoemAnimation = ({
  poemHTML,
  backgroundImageUrl,
  boyImageUrl,
  className = "",
}: PoemAnimationProps) => {
  return (
    <div
      aria-hidden="true"
      className={`${styles.roomStage} ${className}`.trim()}
    >
      <div className={styles.ambientGlow} />

      {backgroundImageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          className={styles.backgroundImage}
          src={backgroundImageUrl}
          alt=""
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : null}

      {/* Main 3D Perspective Gallery Room */}
      <div className={styles.cubeScene}>
        <RoomWalls poemHTML={poemHTML} />
      </div>

      {/* Inverted Floor Reflection */}
      <div className={styles.reflectScene}>
        <RoomWalls poemHTML={poemHTML} />
      </div>

      {/* Centered Foreground Couple Silhouette */}
      <div className={styles.coupleForeground}>
        <div className={styles.coupleRimGlow} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className={styles.coupleImage}
          src={boyImageUrl}
          alt="Between Us couple silhouette"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      </div>
    </div>
  );
};
