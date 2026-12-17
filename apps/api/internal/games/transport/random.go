package transport

import "errors"

type Resource string

const (
	ResourceWood  Resource = "wood"
	ResourceStone Resource = "stone"
	ResourceIron  Resource = "iron"
	ResourceFood  Resource = "food"
)

type RandomStreamName string

const (
	RandomSetup     RandomStreamName = "setup"
	RandomResources RandomStreamName = "resources"
	RandomCards     RandomStreamName = "cards"
	RandomMap       RandomStreamName = "map"
	RandomAI        RandomStreamName = "ai"
)

var RandomStreamNames = []RandomStreamName{RandomSetup, RandomResources, RandomCards, RandomMap, RandomAI}

type RandomStreams map[RandomStreamName]uint32

func nextDomainRandom(state uint32) uint32 {
	if state == 0 {
		state = 0x6d2b79f5
	}
	state ^= state << 13
	state ^= state >> 17
	state ^= state << 5
	if state == 0 {
		return 0x6d2b79f5
	}
	return state
}

func NewRandomStreams(seed uint32) RandomStreams {
	streams := make(RandomStreams, len(RandomStreamNames))
	for index, name := range RandomStreamNames {
		state := seed ^ (0x9e3779b9 * uint32(index+1))
		for round := 0; round < 4; round++ {
			state = nextDomainRandom(state)
		}
		streams[name] = state
	}
	return streams
}

func DrawRandom(streams RandomStreams, name RandomStreamName, upperExclusive uint32) (uint32, RandomStreams, error) {
	if upperExclusive == 0 {
		return 0, streams, errors.New("Transport random bound must be positive")
	}
	current, ok := streams[name]
	if !ok || current == 0 {
		return 0, streams, errors.New("Transport random stream is invalid")
	}
	next := nextDomainRandom(current)
	updated := make(RandomStreams, len(streams))
	for key, value := range streams {
		updated[key] = value
	}
	updated[name] = next
	return next % upperExclusive, updated, nil
}

func ResourceForRoll(roll uint32) (Resource, error) {
	if roll >= 100 {
		return "", errors.New("Transport resource roll must be from 0 through 99")
	}
	if roll < 30 {
		return ResourceWood, nil
	}
	if roll < 60 {
		return ResourceStone, nil
	}
	if roll < 75 {
		return ResourceIron, nil
	}
	return ResourceFood, nil
}

func ResourceQuotas(landCellCount int) (map[Resource]int, error) {
	if landCellCount < 0 {
		return nil, errors.New("Transport land cell count must be nonnegative")
	}
	type target struct {
		resource  Resource
		numerator int
		order     int
	}
	targets := []target{{ResourceWood, 30, 0}, {ResourceStone, 30, 1}, {ResourceIron, 15, 2}, {ResourceFood, 25, 3}}
	quotas := map[Resource]int{ResourceWood: 0, ResourceStone: 0, ResourceIron: 0, ResourceFood: 0}
	assigned := 0
	for _, item := range targets {
		quotas[item.resource] = landCellCount * item.numerator / 100
		assigned += quotas[item.resource]
	}
	for left := 0; left < len(targets); left++ {
		for right := left + 1; right < len(targets); right++ {
			leftRemainder := landCellCount * targets[left].numerator % 100
			rightRemainder := landCellCount * targets[right].numerator % 100
			if rightRemainder > leftRemainder || (rightRemainder == leftRemainder && targets[right].order < targets[left].order) {
				targets[left], targets[right] = targets[right], targets[left]
			}
		}
	}
	for index := 0; index < landCellCount-assigned; index++ {
		quotas[targets[index].resource]++
	}
	return quotas, nil
}
