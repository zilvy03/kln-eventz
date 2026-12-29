package edu.kelaniya.events.commerce.service;

import org.springframework.stereotype.Service;

@Service
public class ProductApprovalService {

    // Check whether the product has been approved
    public boolean isApproved(Long productId) {

        // TODO: Integrate with Member 02 approval workflow
        return false;
    }
}