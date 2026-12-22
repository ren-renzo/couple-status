// Registered standing wardrobe additions. Mask sidecars are read by the color pack generator.
export const expansionArtwork = {
  male: {
    pajamaTop: [
      require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-top.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-left-hand.png')
    ],
    tshirt: [
      require('@/assets/characters/artwork/wardrobe/expansion/male/plain-tshirt.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/male/tshirt-right-arm.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/male/tshirt-left-arm.png')
    ],
    pajamaBottom: require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-bottom.png'),
    pajamaNeckInsert: require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-neck-insert.png'),
    sandals: {
      rear: require('@/assets/characters/artwork/wardrobe/expansion/male/rear-soles.png'),
      front: require('@/assets/characters/artwork/wardrobe/expansion/male/exposed-foreground.png'),
      exposedShadow: require('@/assets/characters/artwork/wardrobe/expansion/male/exposed-contact-shadow.png'),
      trousers: {
        pants: {
          rear: require('@/assets/characters/artwork/wardrobe/expansion/male/dark-trousers-rear-soles.png'),
          front: require('@/assets/characters/artwork/wardrobe/expansion/male/dark-trousers-foreground.png'),
          anatomy: require('@/assets/characters/artwork/wardrobe/expansion/male/dark-trousers-foot-anatomy.png'),
          shadow: require('@/assets/characters/artwork/wardrobe/expansion/male/dark-trousers-contact-shadow.png')
        },
        'cream-pants': {
          rear: require('@/assets/characters/artwork/wardrobe/expansion/male/cream-trousers-rear-soles.png'),
          front: require('@/assets/characters/artwork/wardrobe/expansion/male/cream-trousers-foreground.png'),
          anatomy: require('@/assets/characters/artwork/wardrobe/expansion/male/cream-trousers-foot-anatomy.png'),
          shadow: require('@/assets/characters/artwork/wardrobe/expansion/male/cream-trousers-contact-shadow.png')
        },
        'pajama-bottom': {
          rear: require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-pants-rear-soles.png'),
          front: require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-pants-foreground.png'),
          anatomy: require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-pants-foot-anatomy.png'),
          shadow: require('@/assets/characters/artwork/wardrobe/expansion/male/pajama-pants-contact-shadow.png')
        }
      }
    }
  },
  female: {
    pajamaTop: [
      require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-top.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-right-hand.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-left-hand.png')
    ],
    tshirt: [
      require('@/assets/characters/artwork/wardrobe/expansion/female/plain-tshirt.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/female/tshirt-right-arm.png'),
      require('@/assets/characters/artwork/wardrobe/expansion/female/tshirt-left-arm.png')
    ],
    pajamaBottom: require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-bottom.png'),
    pajamaNeckInsert: require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-neck-insert.png'),
    sandals: {
      rear: require('@/assets/characters/artwork/wardrobe/expansion/female/rear-soles.png'),
      front: require('@/assets/characters/artwork/wardrobe/expansion/female/exposed-foreground.png'),
      exposedShadow: require('@/assets/characters/artwork/wardrobe/expansion/female/exposed-contact-shadow.png'),
      trousers: {
        pants: {
          rear: require('@/assets/characters/artwork/wardrobe/expansion/female/dark-trousers-rear-soles.png'),
          front: require('@/assets/characters/artwork/wardrobe/expansion/female/dark-trousers-foreground.png'),
          anatomy: require('@/assets/characters/artwork/wardrobe/expansion/female/dark-trousers-foot-anatomy.png'),
          shadow: require('@/assets/characters/artwork/wardrobe/expansion/female/dark-trousers-contact-shadow.png')
        },
        'cream-pants': {
          rear: require('@/assets/characters/artwork/wardrobe/expansion/female/cream-trousers-rear-soles.png'),
          front: require('@/assets/characters/artwork/wardrobe/expansion/female/cream-trousers-foreground.png'),
          anatomy: require('@/assets/characters/artwork/wardrobe/expansion/female/cream-trousers-foot-anatomy.png'),
          shadow: require('@/assets/characters/artwork/wardrobe/expansion/female/cream-trousers-contact-shadow.png')
        },
        'pajama-bottom': {
          rear: require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-pants-rear-soles.png'),
          front: require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-pants-foreground.png'),
          anatomy: require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-pants-foot-anatomy.png'),
          shadow: require('@/assets/characters/artwork/wardrobe/expansion/female/pajama-pants-contact-shadow.png')
        }
      }
    }
  }
} as const;
