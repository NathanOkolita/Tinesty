package server

import (
	"crypto/rand"
	"fmt"
	"math/big"
	"regexp"
	"strings"
)

const usernameSuffixAlphabet = "23456789abcdefghjkmnpqrstuvwxyz"

var usernameSuffixPattern = regexp.MustCompile(`^[23456789abcdefghjkmnpqrstuvwxyz]{10}$`)

func randomUsernameSuffix() (string, error) {
	result := make([]byte, 10)
	for index := range result {
		choice, err := rand.Int(rand.Reader, big.NewInt(int64(len(usernameSuffixAlphabet))))
		if err != nil {
			return "", err
		}
		result[index] = usernameSuffixAlphabet[choice.Int64()]
	}
	return string(result), nil
}

// These controlled vocabularies provide privacy-safe, user-selectable aliases.
// A random UUID suffix makes the final posting identity unique.
var usernameAnimals = []string{
	"Badger", "Bear", "Beaver", "Bison", "Bobcat", "Buffalo", "Butterfly", "Camel",
	"Cardinal", "Caribou", "Cheetah", "Chipmunk", "Condor", "Crane", "Deer", "Dolphin",
	"Dove", "Dragonfly", "Eagle", "Falcon", "Finch", "Fox", "Gazelle", "Gecko",
	"Giraffe", "Hare", "Hawk", "Hedgehog", "Heron", "Horse", "Hummingbird", "Jaguar",
	"Kangaroo", "Koala", "Ladybug", "Lemur", "Leopard", "Lion", "Lynx", "Manatee",
	"Meadowlark", "Moose", "Narwhal", "Otter", "Owl", "Panda", "Panther", "Pelican",
	"Penguin", "Puffin", "Rabbit", "Raven", "Robin", "Salamander", "Seal", "Sparrow",
	"Squirrel", "Starfish", "Swan", "Tiger", "Toucan", "Turtle", "Whale", "Wolf",
}

var usernameColors = []string{
	"Amber", "Amethyst", "Apricot", "Aqua", "Azure", "Beige", "Black", "Blue",
	"Blush", "Bronze", "Brown", "Burgundy", "Cerise", "Charcoal", "Cherry", "Cobalt",
	"Copper", "Coral", "Cream", "Crimson", "Cyan", "Denim", "Emerald", "Fuchsia",
	"Gold", "Gray", "Green", "Indigo", "Ivory", "Jade", "Khaki", "Lavender",
	"Lemon", "Lilac", "Lime", "Magenta", "Maroon", "Mint", "Navy", "Ochre",
	"Olive", "Orange", "Orchid", "Peach", "Pearl", "Periwinkle", "Pink", "Plum",
	"Purple", "Red", "Rose", "Ruby", "Rust", "Saffron", "Sapphire", "Scarlet",
	"Silver", "Tan", "Teal", "Topaz", "Turquoise", "Violet", "White", "Yellow",
}

var usernamePlants = []string{
	"Acacia", "Alder", "Aloe", "Apple", "Ash", "Aspen", "Bamboo", "Basil",
	"Begonia", "Birch", "Bluebell", "Bonsai", "Buttercup", "Cactus", "Camellia", "Carnation",
	"Cedar", "Cherry", "Clover", "Cosmos", "Crocus", "Cypress", "Daffodil", "Dahlia",
	"Daisy", "Dogwood", "Elm", "Fern", "Fir", "Gardenia", "Ginger", "Hawthorn",
	"Hazel", "Heather", "Hibiscus", "Holly", "Honeysuckle", "Hyacinth", "Iris", "Ivy",
	"Jasmine", "Juniper", "Lavender", "Lilac", "Lily", "Lotus", "Magnolia", "Maple",
	"Marigold", "Mint", "Moss", "Oak", "Olive", "Orchid", "Palm", "Peony",
	"Pine", "Poppy", "Primrose", "Redwood", "Rose", "Sage", "Tulip", "Willow",
}

func randomUsername() (string, error) {
	choose := func(words []string) (string, error) {
		index, err := rand.Int(rand.Reader, big.NewInt(int64(len(words))))
		if err != nil {
			return "", err
		}
		return words[index.Int64()], nil
	}
	color, err := choose(usernameColors)
	if err != nil {
		return "", err
	}
	animal, err := choose(usernameAnimals)
	if err != nil {
		return "", err
	}
	plant, err := choose(usernamePlants)
	if err != nil {
		return "", err
	}
	suffix, err := randomUsernameSuffix()
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s-%s-%s-%s", color, animal, plant, suffix), nil
}

func canonicalUsername(value string) (string, bool) {
	parts := strings.Split(value, "-")
	if len(parts) != 4 {
		return "", false
	}
	find := func(value string, allowed []string) (string, bool) {
		for _, candidate := range allowed {
			if strings.EqualFold(value, candidate) {
				return candidate, true
			}
		}
		return "", false
	}
	color, ok := find(parts[0], usernameColors)
	if !ok {
		return "", false
	}
	animal, ok := find(parts[1], usernameAnimals)
	if !ok {
		return "", false
	}
	plant, ok := find(parts[2], usernamePlants)
	if !ok {
		return "", false
	}
	suffix := strings.ToLower(parts[3])
	if !usernameSuffixPattern.MatchString(suffix) {
		return "", false
	}
	return fmt.Sprintf("%s-%s-%s-%s", color, animal, plant, suffix), true
}
