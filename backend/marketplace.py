from genlayer import *

class IntelligentMarketplace(gl.Contract):
    nft_owners: TreeMap[u256, Address]
    nft_names: TreeMap[u256, str]
    
    listing_sellers: TreeMap[u256, Address]
    listing_prices: TreeMap[u256, u256]
    listing_nft_ids: TreeMap[u256, u256]
    listing_active: TreeMap[u256, bool]
    
    next_id: u256

    def __init__(self):
        self.next_id = u256(1)

    @gl.public.write
    def mint_mock_nft(self, name: str, creator: Address) -> u256:
        token_id = self.next_id
        self.nft_owners[token_id] = Address(creator)
        self.nft_names[token_id] = name
        self.next_id = token_id + u256(1)
        return token_id

    @gl.public.write
    def list_asset(self, seller: Address, nft_id: u256, price_wei: u256, nft_desc: str) -> u256:
        seller_addr = Address(seller)
        ZERO_ADDR = Address("0x0000000000000000000000000000000000000000")
        
        if price_wei <= u256(0):
            raise Exception("Price must be > 0")
        
        if self.nft_owners.get(nft_id, ZERO_ADDR) != seller_addr:
            raise Exception("You are not the owner of this NFT")

        # FIX: Using the most stable AI prompt function
        is_safe = gl.eq_principle_prompt(
            f"Is this NFT description appropriate? '{nft_desc}'. Respond only with 'yes' or 'no'."
        )
        
        if "no" in is_safe.lower():
            raise Exception("AI rejected description: Unsafe content")

        listing_id = self.next_id
        self.listing_sellers[listing_id] = seller_addr
        self.listing_prices[listing_id] = price_wei
        self.listing_nft_ids[listing_id] = nft_id
        self.listing_active[listing_id] = True
        
        self.nft_owners[nft_id] = ZERO_ADDR
        self.next_id = listing_id + u256(1)
        return listing_id

    @gl.public.write
    def buy_asset(self, listing_id: u256, buyer: Address, paid_wei: u256) -> None:
        if not self.listing_active.get(listing_id, False):
            raise Exception("Listing not active")
        if paid_wei < self.listing_prices[listing_id]:
            raise Exception("Insufficient payment")

        nft_id = self.listing_nft_ids[listing_id]
        self.nft_owners[nft_id] = Address(buyer)
        self.listing_active[listing_id] = False

    @gl.public.view
    def get_nft_owner(self, nft_id: u256) -> Address:
        return self.nft_owners.get(nft_id, Address("0x0000000000000000000000000000000000000000"))